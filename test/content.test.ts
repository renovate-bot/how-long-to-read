/// <reference types="node" />

import assert from 'node:assert/strict';
import { describe, mock, test } from 'node:test';

const getSettings = mock.fn(() => Promise.resolve({ wordsPerMinute: 200 }));
const sendMessage = mock.fn<(message: unknown) => void>();
const body = { innerText: '' };
let onMutation: () => void;

// The content script uses these as soon as it is imported.
Object.assign(globalThis, {
  browser: {
    runtime: { sendMessage },
    storage: { sync: { get: getSettings } },
  },
  document: { body },
  MutationObserver: class {
    observe = mock.fn();
    constructor(callback: () => void) {
      onMutation = callback;
    }
  },
});

const { estimateReadingTime } = await import('../src/content');

describe('content', () => {
  test('recounts at most once per second, and only reports changes', async (t) => {
    t.mock.timers.enable({ apis: ['setTimeout'] });
    getSettings.mock.mockImplementation(() =>
      Promise.resolve({ wordsPerMinute: 200 }),
    );
    body.innerText = 'ducks '.repeat(200);
    await estimateReadingTime();
    sendMessage.mock.resetCalls();

    async function mutateAndWait() {
      onMutation();
      onMutation();
      t.mock.timers.tick(999);
      assert.equal(sendMessage.mock.callCount(), 0);
      t.mock.timers.tick(1);
      await new Promise(setImmediate);
    }

    await mutateAndWait();
    assert.equal(sendMessage.mock.callCount(), 0);

    body.innerText = 'ducks '.repeat(400);
    await mutateAndWait();
    assert.deepEqual(
      sendMessage.mock.calls.map((call) => call.arguments),
      [[{ words: 400, minutes: 2 }]],
    );
  });

  for (const [name, text, wordsPerMinute, expected] of [
    ['500 "ducks"', 'ducks '.repeat(500), 200, { words: 500, minutes: 2.5 }],
    ['960 "ducks"', 'ducks '.repeat(960), 200, { words: 960, minutes: 4.8 }],
    ['60 "ducks"', 'ducks '.repeat(60), 200, { words: 60, minutes: 0.3 }],
    ['500 "ducks"', 'ducks '.repeat(500), 100, { words: 500, minutes: 5 }],
    ['English', "I don't know, it's 10 past 3…", 1, { words: 7, minutes: 7 }],
    ['Chinese', '今天天气很好。', 1, { words: 3, minutes: 3 }],
    ['Hindi', 'मैं हिन्दी में किताब पढ़ता हूँ', 1, { words: 6, minutes: 6 }],
  ] as const) {
    test(`estimates ${name} at ${String(wordsPerMinute)} words per minute`, async () => {
      getSettings.mock.mockImplementation(() =>
        Promise.resolve({ wordsPerMinute }),
      );
      body.innerText = text;
      sendMessage.mock.resetCalls();

      await estimateReadingTime();

      assert.deepEqual(
        sendMessage.mock.calls.map((call) => call.arguments),
        [[expected]],
      );
    });
  }
});

/// <reference types="node" />

import assert from 'node:assert/strict';
import { beforeEach, describe, mock, test } from 'node:test';

import type { Runtime } from 'webextension-polyfill';

const action = {
  enable: mock.fn<(arg: unknown) => void>(),
  disable: mock.fn<(arg: unknown) => void>(),
  setTitle: mock.fn<(arg: unknown) => void>(),
  setBadgeText: mock.fn<(arg: unknown) => void>(),
  onClicked: { addListener: mock.fn() },
};

// The background script uses this as soon as it is imported.
Object.assign(globalThis, {
  browser: {
    action,
    runtime: {
      onInstalled: { addListener: mock.fn() },
      onMessage: { addListener: mock.fn() },
    },
  },
});

const { backgroundMessageListener } = await import('../src/background');

const tabId = 123;
const sender = { tab: { id: tabId } } as Runtime.MessageSender;

function assertCalledOnceWith(fn: typeof action.enable, arg: unknown) {
  assert.deepEqual(
    fn.mock.calls.map((call) => call.arguments),
    [[arg]],
  );
}

describe('background', () => {
  beforeEach(() => {
    for (const fn of [
      action.enable,
      action.disable,
      action.setTitle,
      action.setBadgeText,
    ]) {
      fn.mock.resetCalls();
    }
  });

  for (const [text, minutes] of [
    ['1m', 0.6],
    ['12m', 12.43],
    ['60m', 59.5],
    ['90m', 90.2],
    ['1h', 90.6],
    ['2h', 120],
    ['10h+', 600],
  ] as const) {
    test(`shows an estimate of ${text} based on ${String(minutes)} minutes`, async () => {
      await backgroundMessageListener({ minutes, words: 50 }, sender);

      assertCalledOnceWith(action.enable, tabId);
      assertCalledOnceWith(action.setTitle, {
        title: 'Estimated based on ~50 words\n(Click to refresh estimate)',
        tabId,
      });
      assertCalledOnceWith(action.setBadgeText, { text, tabId });
    });
  }

  test('rounds the number of words to two digits', async () => {
    await backgroundMessageListener({ minutes: 6, words: 1250 }, sender);

    assertCalledOnceWith(action.setTitle, {
      title: `Estimated based on ~${(1300).toLocaleString()} words\n(Click to refresh estimate)`,
      tabId,
    });
  });

  test('hides the estimate when the text is too short', async () => {
    await backgroundMessageListener({ minutes: 0.4, words: 50 }, sender);

    assertCalledOnceWith(action.disable, tabId);
    assertCalledOnceWith(action.setTitle, { title: null, tabId });
    assertCalledOnceWith(action.setBadgeText, { text: null, tabId });
  });
});

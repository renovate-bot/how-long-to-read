/// <reference types="node" />

import assert from 'node:assert/strict';
import { beforeEach, describe, mock, test } from 'node:test';

import type { Runtime } from 'webextension-polyfill';

const action = {
  enable: mock.fn<(arg: unknown) => void>(),
  disable: mock.fn<(arg: unknown) => void>(),
  setTitle: mock.fn<(arg: unknown) => void>(),
  setBadgeText: mock.fn<(arg: unknown) => void>(),
  getBadgeText: () =>
    Promise.resolve(
      (action.setBadgeText.mock.calls.at(-1)?.arguments[0] as { text: string })
        .text,
    ),
  getUserSettings: mock.fn(() => Promise.resolve({ isOnToolbar: false })),
  onUserSettingsChanged: { addListener: mock.fn() },
};
const pageAction = {
  show: mock.fn<(arg: unknown) => void>(),
  hide: mock.fn<(arg: unknown) => void>(),
  setIcon: mock.fn<(arg: { path: string }) => void>(),
  setTitle: mock.fn<(arg: unknown) => void>(),
};

// The background script uses this as soon as it is imported.
Object.assign(globalThis, {
  browser: {
    action,
    pageAction,
    i18n: {
      getMessage: (name: string, substitutions: string[]) =>
        [name, ...substitutions].join(' '),
    },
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
      ...Object.values(pageAction),
    ]) {
      fn.mock.resetCalls();
    }
  });

  for (const [text, minutes] of [
    ['1m', 0.6],
    ['12m', 12.43],
    ['60m', 59.5],
    ['90m', 90.2],
    ['2h', 90.6],
    ['2h', 149],
    ['3h', 150],
    ['10h', 599],
    ['10h+', 600],
  ] as const) {
    test(`shows an estimate of ${text} based on ${String(minutes)} minutes`, async () => {
      await backgroundMessageListener({ minutes, words: 50 }, sender);

      assertCalledOnceWith(action.enable, tabId);
      assertCalledOnceWith(action.setTitle, {
        title: 'actionTitle 50',
        tabId,
      });
      assertCalledOnceWith(action.setBadgeText, { text, tabId });
    });
  }

  for (const message of [
    null,
    'estimate',
    { words: 50 },
    { minutes: 6 },
    { words: '50', minutes: 6 },
    { words: 50, minutes: '6' },
  ]) {
    test(`ignores the invalid message ${JSON.stringify(message)}`, async (t) => {
      const logError = t.mock.method(console, 'error', () => undefined);

      await backgroundMessageListener(message, sender);

      assert.deepEqual(
        logError.mock.calls.map((call) => call.arguments),
        [['[browser.runtime.onMessage] received an invalid message']],
      );
      assert.equal(action.setBadgeText.mock.callCount(), 0);
    });
  }

  test('rounds the number of words to two digits', async () => {
    await backgroundMessageListener({ minutes: 6, words: 1250 }, sender);

    assertCalledOnceWith(action.setTitle, {
      title: `actionTitle ${(1300).toLocaleString()}`,
      tabId,
    });
  });

  test('hides the estimate when the text is too short', async () => {
    await backgroundMessageListener({ minutes: 0.4, words: 50 }, sender);

    assertCalledOnceWith(action.disable, tabId);
    assertCalledOnceWith(action.setTitle, { title: null, tabId });
    assertCalledOnceWith(action.setBadgeText, { text: null, tabId });
    assertCalledOnceWith(pageAction.hide, tabId);
    assert.equal(pageAction.show.mock.callCount(), 0);
  });

  test('shows the estimate in the address bar when it is not on the toolbar', async () => {
    await backgroundMessageListener({ minutes: 700, words: 50 }, sender);

    const [{ path }] = pageAction.setIcon.mock.calls[0].arguments;
    assert.deepEqual(
      Array.from(
        decodeURIComponent(path).matchAll(/<text.*?>(.*?)</g),
        ([, text]) => text,
      ),
      ['10+', 'h'],
    );
    assertCalledOnceWith(pageAction.setTitle, {
      title: 'actionTitle 50',
      tabId,
    });
    assertCalledOnceWith(pageAction.show, tabId);
    assert.equal(pageAction.hide.mock.callCount(), 0);
  });

  test('hides the button in the address bar when it is on the toolbar', async () => {
    action.getUserSettings.mock.mockImplementationOnce(() =>
      Promise.resolve({ isOnToolbar: true }),
    );
    await backgroundMessageListener({ minutes: 5, words: 50 }, sender);

    assertCalledOnceWith(pageAction.hide, tabId);
    assert.equal(pageAction.show.mock.callCount(), 0);
  });
});

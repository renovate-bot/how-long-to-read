import { hasHostsPermission } from './common/host-permission';

import type { Browser, Runtime } from 'webextension-polyfill';
import type { StatsMessage } from './types/messages';

declare const browser: Browser;

export async function backgroundMessageListener(
  message: unknown,
  sender: Runtime.MessageSender,
) {
  const tabId = sender.tab?.id;
  if (!tabId) {
    console.error(
      '[browser.runtime.onMessage] received from unknown tab sender',
    );
    return;
  }

  if (typeof message !== 'object' || message === null) {
    console.error('[browser.runtime.onMessage] received non-object message');
    return;
  }

  if (!('words' in message) || !('minutes' in message)) {
    console.error(
      '[browser.runtime.onMessage] received message without words or minutes',
    );
    return;
  }

  const stats = message as StatsMessage;
  const minutes = Math.round(stats.minutes);
  const words = stats.words.toLocaleString(undefined, {
    maximumSignificantDigits: 2,
  });

  let title: string | null;
  let text: string | null;

  if (minutes >= 1) {
    title =
      `Estimated based on ~${words} words\n` + '(Click to refresh estimate)';
    if (minutes >= 600) {
      text = '10h+';
    } else if (minutes > 90) {
      text = `${Math.floor(minutes / 60).toFixed(0)}h`;
    } else {
      text = `${minutes.toFixed(0)}m`;
    }
    await browser.action.enable(tabId);
  } else {
    title = null;
    text = null;
    await browser.action.disable(tabId);
  }

  await browser.action.setTitle({ title, tabId });
  await browser.action.setBadgeText({ text, tabId });
  browser.action.onClicked.addListener(async () => {
    await browser.tabs.sendMessage(tabId, 'estimateReadingTime');
  });
}

browser.runtime.onInstalled.addListener(async () => {
  console.info('[browser.runtime.onInstalled] extension installed or updated');
  if (!(await hasHostsPermission())) {
    await browser.tabs.create({
      active: true,
      url: browser.runtime.getURL('welcome.html'),
    });
  }
});

browser.runtime.onMessage.addListener(backgroundMessageListener);

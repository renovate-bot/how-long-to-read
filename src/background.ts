import { _ } from './common/browser';
import { getEstimateIcon } from './common/estimate-icon';
import { hasHostsPermission } from './common/host-permission';

import type { Browser, Runtime } from 'webextension-polyfill';
import type { StatsMessage } from './types/messages';

declare const browser: Browser;

/**
 * Shows the estimate of the tab in the address bar, unless there is none or the toolbar already shows it.
 */
async function updatePageAction(tabId: number) {
  const { isOnToolbar } = await browser.action.getUserSettings();
  const estimate = await browser.action.getBadgeText({ tabId });
  if (isOnToolbar || !estimate) {
    await browser.pageAction.hide(tabId);
    return;
  }

  await browser.pageAction.setIcon({ path: getEstimateIcon(estimate), tabId });
  await browser.pageAction.show(tabId);
}

async function updateAllPageActions() {
  const tabs = await browser.tabs.query({});
  await Promise.all(
    tabs.map(async ({ id }) => {
      if (id) {
        await updatePageAction(id);
      }
    }),
  );
}

function isStatsMessage(message: unknown): message is StatsMessage {
  return (
    typeof message === 'object' &&
    message !== null &&
    'words' in message &&
    typeof message.words === 'number' &&
    'minutes' in message &&
    typeof message.minutes === 'number'
  );
}

/** Shows the estimate that the content script of a tab sends. */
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

  if (!isStatsMessage(message)) {
    console.error('[browser.runtime.onMessage] received an invalid message');
    return;
  }

  const minutes = Math.round(message.minutes);
  const words = message.words.toLocaleString(undefined, {
    maximumSignificantDigits: 2,
  });

  let title: string | null;
  let text: string | null;

  if (minutes >= 1) {
    title = _('actionTitle', [words]);
    if (minutes >= 600) {
      text = '10h+';
    } else if (minutes > 90) {
      text = `${Math.round(minutes / 60).toFixed(0)}h`;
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

  browser.pageAction.setTitle({ title, tabId });
  await updatePageAction(tabId);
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

browser.action.onUserSettingsChanged.addListener(updateAllPageActions);

browser.runtime.onMessage.addListener(backgroundMessageListener);

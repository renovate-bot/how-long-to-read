import type { Browser, Permissions } from 'webextension-polyfill';

declare const browser: Browser;

const ALL_HOST_PERMISSION: Permissions.Permissions = {
  origins: ['*://*/*'],
};

/** Returns whether the user lets the extension access all pages. */
export async function hasHostsPermission(): Promise<boolean> {
  return browser.permissions.contains(ALL_HOST_PERMISSION);
}

/** Asks the user to let the extension access all pages. Only works in response to a user action, such as a click. */
export async function requestHostsPermission(): Promise<boolean> {
  return browser.permissions.request(ALL_HOST_PERMISSION);
}

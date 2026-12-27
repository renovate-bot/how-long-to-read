/// <reference types="node" />

import { fileURLToPath } from 'node:url';

import firefox from 'selenium-webdriver/firefox';

const EXTENSION_ID = '{dc5bb564-a9fe-4363-a72a-84f1499acf81}';
// How Firefox writes the ID of the extension in the IDs of its buttons.
const WIDGET_ID = EXTENSION_ID.replace(/[{}]/g, '_');

interface BrowserWindow {
  CustomizableUI: {
    addWidgetToArea(id: string, area: string): void;
  };
  document: Document;
  gBrowser: { selectedTab: object };
}

// The parts of Firefox's internals that are used here. They only exist inside of runInFirefox().
declare const ChromeUtils: {
  importESModule(url: 'resource://gre/modules/ExtensionParent.sys.mjs'): {
    ExtensionParent: {
      GlobalManager: { getExtension(id: string): object };
      apiManager: {
        global: {
          browserActionFor(extension: object): {
            action: {
              getContextData(tab: object): {
                badgeText: string | null;
                title: string;
              };
            };
          };
        };
      };
    };
  };
};
declare const Services: {
  wm: { getMostRecentWindow(type: string): BrowserWindow };
};
declare const WebExtensionPolicy: {
  getByID(id: string): { getURL(path: string): string };
};

// @types/selenium-webdriver does not have this method yet. Firefox 142 cannot load the scripts of an extension that is
// installed with the older installAddon().
interface ExtensionInstaller {
  installWebExtension(
    path: string,
    options: { permanent: boolean },
  ): Promise<unknown>;
}

/** Starts Firefox with the built extension. The version is a number, "esr" or "stable"; Selenium downloads it. */
export async function startFirefox(version: string): Promise<firefox.Driver> {
  const options = new firefox.Options().addArguments('-headless');
  options.setBrowserVersion(version);
  options.enableBidi();
  // Grants the permissions that the extension requests, instead of showing a prompt that tests cannot click.
  options.setPreference('extensions.webextOptionalPermissionPrompts', false);

  const driver = firefox.Driver.createSession(
    options,
    new firefox.ServiceBuilder()
      // Needed to reach the toolbar, which is outside of the web page.
      .addArguments('--allow-system-access')
      .build(),
  );

  try {
    await (driver as unknown as ExtensionInstaller).installWebExtension(
      fileURLToPath(new URL('../dist', import.meta.url)),
      { permanent: false },
    );
  } catch (error) {
    await driver.quit();
    throw error;
  }
  return driver;
}

/**
 * Runs the function with full access to the internals of Firefox. Only its source code is sent to the browser, so it
 * can use its arguments and browser globals, but nothing else from the test. It also cannot contain named functions,
 * because tsx adds a call to a helper of its own to those.
 */
async function runInFirefox<Args extends unknown[], Result>(
  driver: firefox.Driver,
  fn: (...args: Args) => Result,
  ...args: Args
): Promise<Result> {
  await driver.setContext(firefox.Context.CHROME);
  try {
    return await driver.executeScript<Result>(fn, ...args);
  } finally {
    await driver.setContext(firefox.Context.CONTENT);
  }
}

/** Returns the badge text and tooltip of the toolbar button in the current tab. */
export async function getToolbarButton(driver: firefox.Driver) {
  return runInFirefox(
    driver,
    (extensionId) => {
      const { ExtensionParent } = ChromeUtils.importESModule(
        'resource://gre/modules/ExtensionParent.sys.mjs',
      );
      const extension = ExtensionParent.GlobalManager.getExtension(extensionId);
      const { gBrowser } = Services.wm.getMostRecentWindow('navigator:browser');
      const { badgeText, title } = ExtensionParent.apiManager.global
        .browserActionFor(extension)
        .action.getContextData(gBrowser.selectedTab);
      return { badgeText, title };
    },
    EXTENSION_ID,
  );
}

/** Returns the tooltip of the button in the address bar, or null if the button is hidden. */
export async function getAddressBarButtonTitle(driver: firefox.Driver) {
  return runInFirefox(
    driver,
    (widgetId) => {
      const button = Services.wm
        .getMostRecentWindow('navigator:browser')
        .document.getElementById(`pageAction-urlbar-${widgetId}`);
      return button && !button.hidden
        ? button.getAttribute('tooltiptext')
        : null;
    },
    WIDGET_ID,
  );
}

/** Pins the extension to the toolbar, or moves it back to the extensions panel. */
export async function setPinned(driver: firefox.Driver, isPinned: boolean) {
  await runInFirefox(
    driver,
    (widgetId, area) => {
      Services.wm
        .getMostRecentWindow('navigator:browser')
        .CustomizableUI.addWidgetToArea(`${widgetId}-browser-action`, area);
    },
    WIDGET_ID,
    isPinned ? 'nav-bar' : 'unified-extensions-area',
  );
}

/** Opens a page of the extension, such as "options.html", in the current tab. */
export async function openExtensionPage(driver: firefox.Driver, page: string) {
  const url = await runInFirefox(
    driver,
    (extensionId, page) => WebExtensionPolicy.getByID(extensionId).getURL(page),
    EXTENSION_ID,
    page,
  );
  await driver.get(url);
}

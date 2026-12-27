/// <reference types="node" />

import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import {
  after,
  afterEach,
  before,
  beforeEach,
  describe,
  test,
} from 'node:test';

import { By, until } from 'selenium-webdriver';

import {
  getAddressBarButtonTitle,
  getToolbarButton,
  openExtensionPage,
  setPinned,
  startFirefox,
} from './firefox';

import type { AddressInfo } from 'node:net';
import type { Driver } from 'selenium-webdriver/firefox';
import type { Browser } from 'webextension-polyfill';

// Only exists in the pages of the extension.
declare const browser: Browser;

// 142 is the strict_min_version in the manifest.
const FIREFOX_VERSIONS = process.env.FIREFOX_VERSION
  ? [process.env.FIREFOX_VERSION]
  : ['142', 'esr', 'stable'];

const TIMEOUT_MS = 10_000;

// The extension only runs on http(s) pages, so the page cannot be opened from a file.
const server = createServer((request, response) => {
  const text =
    request.url === '/hindi'
      ? 'मैं हिन्दी में किताब पढ़ता हूँ '.repeat(100)
      : 'duck '.repeat(1000);
  response.setHeader('Content-Type', 'text/html; charset=utf-8');
  response.end(`<!doctype html><p>${text}</p>`);
});

before(async () => {
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
});

after(() => {
  server.close();
});

for (const version of FIREFOX_VERSIONS) {
  describe(`Firefox ${version}`, () => {
    let driver: Driver;

    beforeEach(async () => {
      driver = await startFirefox(version);
    });

    afterEach(async () => {
      await driver.quit();
    });

    async function openArticle(path = '') {
      const { port } = server.address() as AddressInfo;
      await driver.get(`http://127.0.0.1:${String(port)}/${path}`);
    }

    async function waitForBadgeText(text: string) {
      await driver.wait(
        async () => (await getToolbarButton(driver)).badgeText === text,
        TIMEOUT_MS,
        `The badge did not show ${text}`,
      );
    }

    test('updates the estimate when the text changes', async () => {
      await openArticle();
      await waitForBadgeText('5m');
      assert.equal(
        (await getToolbarButton(driver)).title,
        'Estimated based on ~1,000 words',
      );

      await driver.executeScript(() => {
        document.body.append('duck '.repeat(1000));
      });
      await waitForBadgeText('10m');
    });

    // Firefox splits words differently than Node.js, which runs the unit tests.
    test('counts words in Hindi', async () => {
      await openArticle('hindi');
      await waitForBadgeText('3m');
    });

    test('applies the reading speed from the options page', async () => {
      await openExtensionPage(driver, 'options.html');
      const selected = await driver.wait(
        until.elementLocated(By.css('option[value="200"]:checked')),
        TIMEOUT_MS,
      );
      assert.equal(await selected.getText(), 'Default (200 words per minute)');
      await driver.findElement(By.css('option[value="100"]')).click();

      await openArticle();
      await waitForBadgeText('10m');
    });

    test('shows the estimate in the address bar unless pinned to the toolbar', async () => {
      const waitForAddressBarButton = (title: string | null) =>
        driver.wait(
          async () => (await getAddressBarButtonTitle(driver)) === title,
          TIMEOUT_MS,
        );

      await openArticle();
      await waitForAddressBarButton('Estimated based on ~1,000 words');
      await setPinned(driver, true);
      await waitForAddressBarButton(null);
      await waitForBadgeText('5m');
      await setPinned(driver, false);
      await waitForAddressBarButton('Estimated based on ~1,000 words');

      await openExtensionPage(driver, 'options.html');
      await driver.wait(
        until.elementLocated(By.css('#address-bar-button.active')),
        TIMEOUT_MS,
      );
      await setPinned(driver, true);
      await driver.wait(
        until.elementLocated(By.css('#toolbar-button.active')),
        TIMEOUT_MS,
      );
    });

    test('goes through the steps of the welcome page', async () => {
      const waitForStep = (id: string) =>
        driver.wait(async () => {
          const sections = await driver.findElements(
            By.css('section:not([inert])'),
          );
          return (
            sections.length === 1 &&
            (await sections[0].getAttribute('id')) === id
          );
        }, TIMEOUT_MS);

      await openExtensionPage(driver, 'welcome.html');
      // Firefox grants the permission when it installs the extension.
      await waitForStep('settings-section');

      await driver.executeScript(() =>
        browser.permissions.remove({ origins: ['*://*/*'] }),
      );
      await waitForStep('host-permission-section');

      await driver.findElement(By.id('grant-hosts-permission')).click();
      await waitForStep('settings-section');
    });
  });
}

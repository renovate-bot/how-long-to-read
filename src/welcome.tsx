import { h } from 'jsx-dom/min';

import { _ } from './common/browser';
import {
  hasHostsPermission,
  requestHostsPermission,
} from './common/host-permission';
import { createReadingSpeedSelect } from './common/reading-speed-select';

import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

async function init() {
  const hostsPermissionSection = (
    <section id="host-permission-section">
      <h2>{_('welcomeHostsPermissionSectionTitle')}</h2>
      <p>{_('welcomeHostsPermissionSectionDescription')}</p>
      <div class="action-button">
        <button
          id="grant-hosts-permission"
          type="button"
          onClick={requestHostsPermission}
        >
          {_('welcomeHostsPermissionActionButton')}
        </button>
      </div>
    </section>
  ) as HTMLElement;

  const settingsSection = (
    <section id="settings-section">
      <h2>{_('welcomeSettingsSectionTitle')}</h2>
      <div class="action-dropdown">
        <label htmlFor="wordsPerMinute">{_('optionsReadingSpeedLabel')}</label>
        {await createReadingSpeedSelect()}
      </div>
      <div class="action-button">
        <button
          id="close"
          type="button"
          onClick={() => {
            window.close();
          }}
        >
          {_('welcomeCloseButton')}
        </button>
      </div>
    </section>
  ) as HTMLElement;

  async function chooseStep() {
    const hasPermission = await hasHostsPermission();
    hostsPermissionSection.inert = hasPermission;
    settingsSection.inert = !hasPermission;
  }

  browser.permissions.onAdded.addListener(chooseStep);
  browser.permissions.onRemoved.addListener(chooseStep);
  await chooseStep();

  document.title = _('extensionName');
  document.body.replaceChildren(
    <h1>{_('extensionName')}</h1>,
    <p>{_('welcomeDescription')}</p>,
    hostsPermissionSection,
    settingsSection,
  );
}

void init();

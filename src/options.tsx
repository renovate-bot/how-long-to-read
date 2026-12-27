import { h } from 'jsx-dom/min';

import { _ } from './common/browser';
import { getEstimateIcon } from './common/estimate-icon';
import { createReadingSpeedSelect } from './common/reading-speed-select';

import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

async function init() {
  const readingSpeedSelect = await createReadingSpeedSelect();

  const buttonLocationDescription = (<p />) as HTMLParagraphElement;
  const addressBarButton = (
    <span id="address-bar-button" class="button">
      <img src={getEstimateIcon('5m')} alt="" />
    </span>
  ) as HTMLSpanElement;
  const toolbarButton = (
    <span id="toolbar-button" class="button">
      <img src="./icons/logo.svg" alt="" />
      <span class="badge">5m</span>
    </span>
  ) as HTMLSpanElement;

  function updateButtonLocation({ isOnToolbar = false }) {
    buttonLocationDescription.textContent = _(
      isOnToolbar
        ? 'optionsButtonLocationToolbarDescription'
        : 'optionsButtonLocationAddressBarDescription',
    );
    addressBarButton.classList.toggle('active', !isOnToolbar);
    toolbarButton.classList.toggle('active', isOnToolbar);
  }

  browser.action.onUserSettingsChanged.addListener(updateButtonLocation);
  updateButtonLocation(await browser.action.getUserSettings());

  document.title = _('extensionName');
  document.body.replaceChildren(
    <div class="panel-section panel-section-formElements">
      <div class="panel-formElements-item">
        <label htmlFor="wordsPerMinute">{_('optionsReadingSpeedLabel')}</label>
        {readingSpeedSelect}
      </div>

      <h2>{_('optionsButtonLocationSectionTitle')}</h2>
      {buttonLocationDescription}
      <div id="button-location-demo" aria-hidden="true">
        <div class="toolbar">
          <div class="address-bar">
            {addressBarButton}
            <img
              class="browser-icon"
              src="./icons/acorn/bookmarks-12.svg"
              alt=""
            />
          </div>
          <img
            class="browser-icon"
            src="./icons/acorn/download-16.svg"
            alt=""
          />
          {toolbarButton}
        </div>
      </div>
    </div>,
  );
}

void init();

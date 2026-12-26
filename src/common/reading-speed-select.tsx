import { h } from 'jsx-dom/min';

import { _ } from './browser';
import { getWordsPerMinute, setWordsPerMinute } from './settings';

import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

/**
 * Creates a dropdown that shows and changes the saved reading speed.
 */
export async function createReadingSpeedSelect() {
  const select = (
    <select
      id="wordsPerMinute"
      onChange={async () => {
        await setWordsPerMinute(parseInt(select.value, 10));
      }}
    >
      <option value="100">{_('optionsReadingSpeedSlow')}</option>
      <option value="150">{_('optionsReadingSpeedSlower')}</option>
      <option value="200">{_('optionsReadingSpeedDefault')}</option>
      <option value="250">{_('optionsReadingSpeedFaster')}</option>
      <option value="300">{_('optionsReadingSpeedFast')}</option>
      <option value="450">{_('optionsReadingSpeedFastest')}</option>
      <option value="600">{_('optionsReadingSpeedSpeedReader')}</option>
    </select>
  ) as HTMLSelectElement;

  async function update() {
    select.value = (await getWordsPerMinute()).toFixed(0);
  }

  browser.storage.sync.onChanged.addListener(update);
  await update();
  return select;
}

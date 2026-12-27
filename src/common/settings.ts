import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

/** Returns the saved reading speed, or the default one. */
export async function getWordsPerMinute(): Promise<number> {
  const { wordsPerMinute } = await browser.storage.sync.get({
    wordsPerMinute: 200,
  });
  return Number(wordsPerMinute);
}

/** Saves the reading speed. */
export async function setWordsPerMinute(wordsPerMinute: number): Promise<void> {
  await browser.storage.sync.set({ wordsPerMinute });
}

import { StatsMessage } from './types/messages';

import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' });

function countWords(text: string) {
  let words = 0;
  for (const { segment } of segmenter.segment(text)) {
    // Not using isWordLike, because it is false for many Hindi and Tamil words in Firefox.
    if (/[\p{L}\p{N}]/u.test(segment)) {
      words++;
    }
  }
  return words;
}

/**
 * Estimates the reading time of a document.
 */
export async function estimateReadingTime() {
  const { wordsPerMinute } = await browser.storage.sync.get({
    wordsPerMinute: 200,
  });
  const words = countWords(document.body.innerText);
  const minutes = words / Number(wordsPerMinute);
  await browser.runtime.sendMessage({ words, minutes } satisfies StatsMessage);
}

browser.runtime.onMessage.addListener(async (message: unknown) => {
  if (message === 'estimateReadingTime') {
    await estimateReadingTime();
  }
});

void estimateReadingTime();

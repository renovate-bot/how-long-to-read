import { getWordsPerMinute } from './common/settings';
import { StatsMessage } from './types/messages';

import type { Browser } from 'webextension-polyfill';

declare const browser: Browser;

const RECOUNT_INTERVAL_MS = 1000;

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

let lastWords: number | undefined;

/**
 * Estimates the reading time of the document, unless its number of words is still the same.
 */
export async function estimateReadingTime() {
  const words = countWords(document.body.innerText);
  if (words === lastWords) {
    return;
  }
  lastWords = words;
  const minutes = words / (await getWordsPerMinute());
  await browser.runtime.sendMessage({ words, minutes } satisfies StatsMessage);
}

let isRecountScheduled = false;

// Observes the document and not its body, since some sites replace the body.
new MutationObserver(() => {
  if (isRecountScheduled) {
    return;
  }
  isRecountScheduled = true;
  setTimeout(() => {
    isRecountScheduled = false;
    void estimateReadingTime();
  }, RECOUNT_INTERVAL_MS);
}).observe(document, { characterData: true, childList: true, subtree: true });

void estimateReadingTime();

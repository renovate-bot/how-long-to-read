import { h } from 'jsx-dom/min';

import { _ } from './common/browser';
import { createReadingSpeedSelect } from './common/reading-speed-select';

async function init() {
  const readingSpeedSelect = await createReadingSpeedSelect();

  document.title = _('extensionName');
  document.body.replaceChildren(
    <div class="panel-section panel-section-formElements">
      <div class="panel-formElements-item">
        <label htmlFor="wordsPerMinute">{_('optionsReadingSpeedLabel')}</label>
        {readingSpeedSelect}
      </div>
    </div>,
  );
}

void init();

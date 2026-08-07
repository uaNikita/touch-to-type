import fs from 'node:fs';
import path from 'node:path';

import * as cheerio from 'cheerio';
import _ from 'lodash';

const requestFinishDate = 10 * 60 * 1000 + Date.now();
const requestDelay = 500;

// keyed by syllable length, then by the syllable itself, holding how often it was seen
type Syllables = Record<string, Record<string, number>>;

interface Language {
  language: string;
  subdomain: string;
  regex: string;
  requestedURLs: string[];
  syllables: Syllables;
  nouns: Record<string, number>;
}

const emptyLanguage = () => ({
  requestedURLs: [],
  syllables: { 2: {}, 3: {}, 4: {} },
  nouns: {},
});

const languages: Language[] = [
  {
    language: 'english',
    subdomain: 'en',
    regex: 'a-z',
    ...emptyLanguage(),
  },
  {
    language: 'russian',
    subdomain: 'ru',
    regex: 'ёа-я',
    ...emptyLanguage(),
  },
];

const repeatIfNeeded = (func: () => void): boolean => {
  if ((Date.now() + requestDelay) > requestFinishDate) {
    return false;
  }

  setTimeout(func, requestDelay);

  return true;
};

const get = (): Promise<void> => (
  Promise
    .all(languages.map(({ subdomain }) => (
      fetch(`https://${subdomain}.wikipedia.org/wiki/Special:Random`)
    )))
    .then(responses => (
      Promise.all(responses.map((response, i) => {
        if (!response.ok) {
          throw new Error('Bad response from server');
        }

        if (languages[i].requestedURLs.includes(response.url)) {
          throw new Error('URL already was requested');
        }

        console.log(`url - '${response.url}'`); // eslint-disable-line no-console

        languages[i].requestedURLs.push(response.url);

        return response.text();
      }))
    ))
    .then(htmls => {
      htmls.forEach((html, idx) => {
        const $ = cheerio.load(html);
        const text = $('#mw-content-text p').text().toLowerCase();
        const characters = text.split('');
        const language = languages[idx];

        const saveSyllable = (index: number, length: number) => {
          const letters = characters.slice(index, index + length);

          if (
            letters.length === length
            && letters.every(c => new RegExp(`^[${language.regex}]$`).test(c))
          ) {
            const data = language.syllables[length];
            const key = letters.join('');

            data[key] = (data[key] || 0) + 1;
          }
        };

        text
          .replace(new RegExp(`[^${language.regex} ]`, 'g'), '')
          .split(' ')
          .filter(w => w.length > 3)
          .forEach(w => {
            language.nouns[w] = (language.nouns[w] || 0) + 1;
          });

        characters.forEach((character, i) => (
          [2, 3, 4].forEach(current => saveSyllable(i, current))
        ));
      });

      console.log('parsed'); // eslint-disable-line no-console

      if (repeatIfNeeded(get)) {
        return;
      }

      console.log('Results are saved for languages:'); // eslint-disable-line no-console

      languages.forEach((o, i) => {
        const pathToLanguage = path.join(`constants/languages/${o.language}`);

        // a noun seen three times or fewer is usually a typo or a name out of one article
        o.nouns = _.pickBy(o.nouns, s => s > 3);
        fs.writeFileSync(
          path.join(`${pathToLanguage}/nouns.json`),
          JSON.stringify(o.nouns), 'utf8',
        );

        // syllables repeat far more than whole words do, so they clear a lower bar
        o.syllables = _.mapValues(o.syllables, obj => _.pickBy(obj, s => s > 2));
        fs.writeFileSync(
          path.join(`${pathToLanguage}/syllables.json`),
          JSON.stringify(o.syllables), 'utf8',
        );

        console.log(`${i + 1}. ${o.language}`); // eslint-disable-line no-console
      });
    })
    .catch(error => {
      // eslint-disable-next-line no-console
      console.error(error instanceof Error ? error.message : error);

      repeatIfNeeded(get);
    })
);

get();

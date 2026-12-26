// downloads the avatar pictures `constants/avatars.ts` names into `public/avatars/`, with the
// license they come under: `npm run avatars`. it is the whole of how an avatar gets into this
// repository, so "which picture, from where" is a file rather than a memory.
//
// this is not part of any build. the svg files are committed, so a clone needs nothing from
// GitHub — running this is for changing the table, and the diff it produces is the review.
//
// node runs it itself, so the relative import names its extension and nothing here goes
// through an alias.

import fs from 'node:fs';
import path from 'node:path';

import { AVATAR_THEMES, AVATARS } from '../constants/avatars.ts';

// a commit rather than `main`, so the same table fetches the same drawings next year. move it
// on purpose, and look at the diff when you do
const REF = '1ffb34c752ecf5d402f04cfb4b392c77f57c54bc';
const RAW = `https://raw.githubusercontent.com/microsoft/fluentui-emoji/${REF}`;

const DIR = path.join(process.cwd(), 'public', 'avatars');

// an emoji with skin tones keeps its flat drawing one folder deeper, under the default yellow,
// and says so in its file name
const candidates = (emoji: string) => {
  const file = emoji.toLowerCase().replaceAll(' ', '_');

  return [`assets/${emoji}/Flat/${file}_flat.svg`, `assets/${emoji}/Default/Flat/${file}_flat_default.svg`];
};

const url = (assetPath: string) => `${RAW}/${assetPath.split('/').map(encodeURIComponent).join('/')}`;

// the drawings are on a 32-unit grid with coordinates to four places. two places is a
// hundredth of a unit, a fiftieth of a pixel at the largest size the picker draws one, and a
// third off every file
const tidy = (svg: string) => svg
  .replace(/-?\d*\.\d{3,}/g, number => String(Number(Number(number).toFixed(2))))
  .trim();

const fetchText = async (address: string) => {
  const response = await fetch(address);

  return response.ok ? response.text() : null;
};

const fetchEmoji = async (emoji: string) => {
  for (const candidate of candidates(emoji)) {
    const svg = await fetchText(url(candidate));

    if (svg) {
      return svg;
    }
  }

  throw new Error(`no flat drawing of "${emoji}" at ${REF}`);
};

fs.mkdirSync(DIR, { recursive: true });

const wanted = new Set<string>();
let bytes = 0;

for (const theme of AVATAR_THEMES) {
  for (const [name, emoji] of Object.entries(AVATARS[theme])) {
    const svg = tidy(await fetchEmoji(emoji));

    fs.writeFileSync(path.join(DIR, `${name}.svg`), `${svg}\n`);
    wanted.add(`${name}.svg`);
    bytes += svg.length;
  }
}

// MIT asks for its notice to travel with the copies, and this folder is where the copies are
const license = await fetchText(url('LICENSE'));

if (!license) {
  throw new Error(`no LICENSE at ${REF}`);
}

fs.writeFileSync(path.join(DIR, 'LICENSE'), license);
wanted.add('LICENSE');

// a picture taken out of the table goes from the folder too
for (const file of fs.readdirSync(DIR)) {
  if (!wanted.has(file)) {
    fs.rmSync(path.join(DIR, file));
  }
}

process.stdout.write(`${wanted.size - 1} avatars, ${Math.round(bytes / 1024)} kB\n`);

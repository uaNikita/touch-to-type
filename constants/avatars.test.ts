// the table of avatars and the folder of pictures, which have to say the same thing: an id with
// no file is a broken image in the header of everybody wearing it, and nothing else would
// notice. `npm run avatars` writes the folder from the table, so the two only part when one is
// edited by hand.

import fs from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'vitest';

import { AVATAR_NAMES, isAvatar } from './avatars';

const DIR = path.join(process.cwd(), 'public', 'avatars');

const pictures = fs.readdirSync(DIR).filter(file => file.endsWith('.svg'));

describe('avatars', () => {
  it('gives no two pictures one id, even across themes', () => {
    expect(new Set(AVATAR_NAMES).size).toBe(AVATAR_NAMES.length);
  });

  it('has a picture for every id and none for an id it does not list', () => {
    expect(pictures.map(file => file.replace(/\.svg$/, '')).sort()).toEqual([...AVATAR_NAMES].sort());
  });

  // a fetch that answered with an error page would still have written a file
  it('holds drawings in the folder', () => {
    pictures.forEach(file => {
      expect(fs.readFileSync(path.join(DIR, file), 'utf8'), file).toMatch(/^<svg[\s>]/);
    });
  });

  it('ships the license the pictures come under beside them', () => {
    expect(fs.readFileSync(path.join(DIR, 'LICENSE'), 'utf8')).toMatch(/MIT License/);
  });

  it('takes an id from the table and nothing else', () => {
    expect(isAvatar('fox')).toBe(true);
    expect(isAvatar('Fox')).toBe(false);
    expect(isAvatar('toString')).toBe(false);
    expect(isAvatar(null)).toBe(false);
    expect(isAvatar(7)).toBe(false);
  });
});

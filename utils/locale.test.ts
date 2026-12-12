import { describe, expect, it } from 'vitest';

import { barePath, localeOf, localePath } from './locale';

// a link is put in a locale in the browser and a redirect on the server, out of the same three
// functions — and a path that lost its prefix on either side is a visitor dropped into english
describe('locale paths', () => {
  it('reads the locale off the first segment and nothing else', () => {
    expect(localeOf('/')).toBe('en');
    expect(localeOf('/practice')).toBe('en');
    expect(localeOf('/ru')).toBe('ru');
    expect(localeOf('/ru/practice')).toBe('ru');
    expect(localeOf('/ru?x=1')).toBe('ru');
    expect(localeOf('/rules')).toBe('en');
    expect(localeOf('/practice/ru')).toBe('en');
  });

  it('puts a path in a locale, the home page and its anchors included', () => {
    expect(localePath('en', '/practice')).toBe('/practice');
    expect(localePath('ru', '/practice')).toBe('/ru/practice');
    expect(localePath('ru', '/')).toBe('/ru');
    expect(localePath('ru', '/#top')).toBe('/ru#top');
    expect(localePath('ru', '/help#learn')).toBe('/ru/help#learn');
  });

  it('leaves alone anything that is not a path in the app', () => {
    expect(localePath('ru', '#learn')).toBe('#learn');
    expect(localePath('ru', 'mailto:hello@example.com')).toBe('mailto:hello@example.com');
    expect(localePath('ru', '//example.com/x')).toBe('//example.com/x');
  });

  it('takes the locale back off, and round-trips', () => {
    expect(barePath('/ru/practice')).toBe('/practice');
    expect(barePath('/ru')).toBe('/');
    expect(barePath('/practice')).toBe('/practice');
    for (const path of ['/', '/practice', '/help#learn', '/settings/account']) {
      expect(barePath(localePath('ru', path))).toBe(path);
    }
  });
});

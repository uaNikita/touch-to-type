// @vitest-environment node
//
// node rather than the project's jsdom: sass-embedded talks to its compiler over a child
// process, and nothing here touches a document
import { fileURLToPath } from 'node:url';

import { compileAsync } from 'sass-embedded';
import { beforeAll, describe, expect, it } from 'vitest';

import { SETTING_VALUES } from 'constants/defaultState';

// every palette a visitor can pick, held to what ours are held to: text that reads, an accent
// that can be found, and a next key that neither the caret nor a finger can be mistaken for. it
// reads the compiled stylesheet rather than a copy of the colours, because _tokens.scss is the
// only place a colour is written down — a second list here would be one that could disagree.
//
// the numbers are WCAG's: 7:1 for the text being read, 4.5:1 for every other colour that is
// text somewhere (the nav, a caption, what has been typed, an error under a field, a delta), and
// 3:1 for the accent, which is a line and a fill rather than a letter

type Tokens = Record<string, string>;

const TOKENS = fileURLToPath(new URL('../static/styles/_tokens.scss', import.meta.url));

// ---------------------------------------------------------------- colour

const lin = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

const enc = (c: number) => {
  const clamped = Math.min(1, Math.max(0, c));

  return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
};

const rgbOf = (hex: string) => {
  expect(hex, `${hex} is a hex colour`).toMatch(/^#[0-9a-f]{6}$/i);

  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
};

const luminance = (rgb: number[]) => {
  const [r, g, b] = rgb.map(lin);

  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a: number[], b: number[]) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);

  return (hi + 0.05) / (lo + 0.05);
};

const oklchOf = (rgb: number[]) => {
  const [r, g, b] = rgb.map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  return [L, Math.hypot(A, B), (Math.atan2(B, A) * 180 / Math.PI + 360) % 360];
};

const rgbOfOklch = ([L, C, H]: number[]) => {
  const A = C * Math.cos(H * Math.PI / 180);
  const B = C * Math.sin(H * Math.PI / 180);
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;

  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map(enc);
};

const hueDistance = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;

  return d > 180 ? 360 - d : d;
};

// `color-mix(in oklab, a p%, b)` the way a browser does it: a straight line between the two, which
// is the hue and the chroma taken as one point on the wheel
const mixOklab = (a: number[], b: number[], share: number) => {
  const [la, ca, ha] = oklchOf(a);
  const [lb, cb, hb] = oklchOf(b);
  const along = (fn: (radians: number) => number) => (
    ca * fn(ha * Math.PI / 180) * share + cb * fn(hb * Math.PI / 180) * (1 - share)
  );
  const [A, B] = [along(Math.cos), along(Math.sin)];

  return rgbOfOklch([
    la * share + lb * (1 - share), Math.hypot(A, B), Math.atan2(B, A) * 180 / Math.PI,
  ]);
};

// ---------------------------------------------------------------- the stylesheet

// every rule's custom properties, keyed by selector. a rule inside the media query keys the
// same way as one outside it, which is fine here: the selectors the query holds are its own
const rulesOf = (css: string) => {
  const rules = new Map<string, Tokens>();

  for (const [, selectors, body] of css.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    const declarations = Object.fromEntries(
      [...body.matchAll(/(--tt-[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value.trim()]),
    );

    selectors.split(',').forEach(selector => {
      const key = selector.replace(/['"\s]/g, '');

      rules.set(key, { ...rules.get(key), ...declarations });
    });
  }

  return rules;
};

// what a theme's own set declares twice: the base's formula, and over it the value ours was drawn
// with
const overriddenIn = (css: string, theme: 'light' | 'dark') => {
  const [, body] = css.match(new RegExp(`\\[data-theme=['"]?${theme}['"]?\\] \\{([^{}]*)\\}`))!;
  const names = [...body.matchAll(/(--tt-[\w-]+):/g)].map(([, name]) => name);

  return names.filter((name, i) => names.indexOf(name) !== i);
};

let css: string;
let rules: Map<string, Tokens>;

beforeAll(async () => {
  ({ css } = await compileAsync(TOKENS));
  rules = rulesOf(css);
}, 30_000);

const LIGHT = SETTING_VALUES.lightPalette;
const DARK = SETTING_VALUES.darkPalette;

// what an element is painted with under each palette: our set, the dark set over it, and the
// palette's own rule over both. ours has no rule of its own, which is what `default` means
const tokensOf = (kind: 'light' | 'dark', name: string): Tokens => (
  kind === 'light'
    ? { ...rules.get(':root'), ...rules.get(`[data-light-palette=${name}]`) }
    : {
      ...rules.get(':root'),
      ...rules.get('[data-theme=dark]'),
      ...rules.get(`[data-theme=dark][data-dark-palette=${name}]`),
    }
);

// the accent at text size, which the base works out of two of the eight rather than a palette
// naming it — so this evaluates the formula the base wrote, in whichever of its forms it is
const accentTextOf = (tokens: Tokens) => {
  const value = tokens['--tt-accent-text'];

  if (value === 'var(--tt-accent)') {
    return rgbOf(tokens['--tt-accent']);
  }

  const mix = value.match(/^color-mix\(in oklab, var\(--tt-accent\) (\d+)%, var\(--tt-ink\)\)$/);

  if (mix) {
    return mixOklab(rgbOf(tokens['--tt-accent']), rgbOf(tokens['--tt-ink']), Number(mix[1]) / 100);
  }

  return rgbOf(value);
};

const CHARTS = ['hits', 'typos', 'learn', 'practice', 'race'];

const palettes = [
  ...LIGHT.map(name => ['light', name] as const),
  ...DARK.map(name => ['dark', name] as const),
];

describe('every palette a visitor can pick', () => {
  it('has a rule in the stylesheet, and every rule there is one a visitor can pick', () => {
    const named = (prefix: RegExp) => [...rules.keys()]
      .map(selector => selector.match(prefix)?.[1])
      .filter(Boolean)
      .sort();

    expect(named(/^\[data-light-palette=(\w+)\]$/))
      .toEqual(LIGHT.filter(name => name !== 'default').sort());

    expect(named(/^\[data-theme=dark\]\[data-dark-palette=(\w+)\]$/))
      .toEqual(DARK.filter(name => name !== 'default').sort());
  });

  // the second copy is the one a visitor gets who left the theme to their system, and the two
  // are written by one loop — this is what keeps it that way
  it.each(DARK.filter(name => name !== 'default'))(
    'dark %s is the same whether chosen or left to the system',
    name => {
      expect(rules.get(`[data-theme=system][data-dark-palette=${name}]`))
        .toEqual(rules.get(`[data-theme=dark][data-dark-palette=${name}]`));
    },
  );

  // the two sit on one element, so a value ours writes over a formula stays there under every
  // other palette unless that one writes the formula again. it did not, and github's blue came with
  // our brown links
  it.each(palettes.filter(([, name]) => name !== 'default'))(
    '%s %s wears none of the values drawn for ours',
    (kind, name) => {
      const overridden = overriddenIn(css, kind);
      const own = rules.get(kind === 'light'
        ? `[data-light-palette=${name}]`
        : `[data-theme=dark][data-dark-palette=${name}]`)!;

      expect(overridden).not.toEqual([]);
      expect(overridden.filter(token => !own[token]?.includes('var(--tt-'))).toEqual([]);
    },
  );

  describe.each(palettes)('%s %s', (kind, name) => {
    const tokens = () => tokensOf(kind, name);
    const bg = () => rgbOf(tokens()['--tt-bg']);
    const ratio = (token: string) => contrast(rgbOf(tokens()[token]), bg());

    it('sets its text at 7:1 on its ground', () => {
      expect(ratio('--tt-ink')).toBeGreaterThanOrEqual(7);
    });

    it.each(['--tt-chrome', '--tt-muted', '--tt-error', '--tt-ok'])(
      'sets %s at 4.5:1, since each is text somewhere',
      token => {
        expect(ratio(token)).toBeGreaterThanOrEqual(4.5);
      },
    );

    it('draws its accent at 3:1, and at 4.5:1 where it is text', () => {
      expect(ratio('--tt-accent')).toBeGreaterThanOrEqual(3);
      expect(contrast(accentTextOf(tokens()), bg())).toBeGreaterThanOrEqual(4.5);
    });

    // the charts' fills belong to the base and were checked against our ground; a palette moves
    // the ground under them, and this is what says they still stand off it
    it.each(CHARTS)('keeps the %s bars at 3:1', chart => {
      const [, l, c, h] = tokens()[`--tt-chart-${chart}`]
        .match(/^oklch\(([\d.]+) ([\d.]+) ([\d.]+)\)$/)!.map(Number);

      expect(contrast(rgbOfOklch([l, c, h]), bg())).toBeGreaterThanOrEqual(3);
    });

    // the caret must not look like an error, and the next key must not look like the caret or
    // like a finger: the fingers run 48°–222°, so the next key stays between our 265 and 305 —
    // the far side of the pinky's steel blue, never towards it
    it('keeps the caret, the error and the next key apart', () => {
      const [, , accentHue] = oklchOf(rgbOf(tokens()['--tt-accent']));
      const [, , errorHue] = oklchOf(rgbOf(tokens()['--tt-error']));
      const nextHue = Number(tokens()['--tt-next-hue']);

      expect(hueDistance(accentHue, errorHue)).toBeGreaterThanOrEqual(30);
      expect(hueDistance(accentHue, nextHue)).toBeGreaterThanOrEqual(35);
      expect(nextHue).toBeGreaterThanOrEqual(265);
      expect(nextHue).toBeLessThanOrEqual(305);
    });
  });
});

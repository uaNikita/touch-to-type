import { useSyncExternalStore } from 'react';

// the charts' colours, read out of the design system at run time.
//
// recharts takes a colour as a prop rather than from a stylesheet, which is why these were
// written out in the component — and being written out is why they stayed light-theme values on
// a dark page: a literal can only be right in one of the two themes. so the values live in
// _tokens.scss like every other colour and this is what fetches them.
//
// the stylesheet is an external system that react does not own, and `data-theme` on <html> is
// what changes the answer — so this is a subscription rather than an effect that writes state:
// `useSyncExternalStore` over a MutationObserver on that attribute and the two palettes beside
// it, and over the system's own setting, which `system` follows. it also means nothing
// here depends on `ThemeSync` in app/root.tsx having run first, which an effect would have.
const FALLBACK = {
  hits: '#5d9669',
  typos: '#a83634',
  learn: '#5c87ec',
  practice: '#b68028',
  race: '#8d559a',
  grid: 'rgba(32, 31, 29, 0.16)',
  axis: '#726e6e',
};

export type ChartColours = typeof FALLBACK;

const TOKENS: Record<keyof ChartColours, string> = {
  hits: '--tt-chart-hits',
  typos: '--tt-chart-typos',
  learn: '--tt-chart-learn',
  practice: '--tt-chart-practice',
  race: '--tt-chart-race',
  // the two that are not a series: the hairline behind the bars and the axis labels. they are
  // the ordinary rule and muted roles rather than chart colours of their own — a grid that
  // needed its own token would be a grid the rest of the page disagrees with
  grid: '--tt-rule',
  axis: '--tt-muted',
};

// the snapshot has to keep its identity between reads or `useSyncExternalStore` re-renders for
// ever, so the object is rebuilt when the attribute changes and cached until it does again.
// the fallbacks are the light values, which is what a render before the first read draws with —
// and that costs nothing: a chart is never in the server markup, since `ResponsiveContainer`
// measures its parent and there is nothing to measure until a browser has one
let cache: ChartColours = FALLBACK;

const read = () => {
  const style = getComputedStyle(document.documentElement);

  cache = Object.fromEntries(
    Object.entries(TOKENS).map(([key, token]) => [
      key,
      style.getPropertyValue(token).trim() || FALLBACK[key as keyof ChartColours],
    ]),
  ) as ChartColours;
};

// two things change the answer: the attribute, and — while it says `system` — the visitor's own
// setting, which can turn dark at sunset with the page open and nothing in it touched
const subscribe = (changed: () => void) => {
  const update = () => {
    read();

    changed();
  };

  const observer = new MutationObserver(update);

  observer.observe(document.documentElement, {
    attributes: true,
    // the palettes as well: the series are the base's, but the grid and the axis are the rule and
    // the muted grey, and those are the palette's
    attributeFilter: ['data-theme', 'data-light-palette', 'data-dark-palette'],
  });

  const system = window.matchMedia('(prefers-color-scheme: dark)');

  system.addEventListener('change', update);

  // the first read is here rather than in the snapshot, which has to be a plain getter
  update();

  return () => {
    observer.disconnect();

    system.removeEventListener('change', update);
  };
};

const useChartColours = (): ChartColours => useSyncExternalStore(
  subscribe,
  () => cache,
  () => FALLBACK,
);

export default useChartColours;

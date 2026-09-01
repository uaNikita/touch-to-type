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
// `useSyncExternalStore` over a MutationObserver on that one attribute. it also means nothing
// here depends on `ThemeSync` in app/root.tsx having run first, which an effect would have.
const FALLBACK = {
  hits: '#59922b',
  typos: '#f05b4f',
  learn: '#0544d3',
  practice: '#d97706',
  race: '#0891b2',
  grid: 'rgba(32, 31, 29, 0.16)',
  axis: '#7d7979',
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

const subscribe = (changed: () => void) => {
  const observer = new MutationObserver(() => {
    read();

    changed();
  });

  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-theme'],
  });

  // the first read is here rather than in the snapshot, which has to be a plain getter
  read();

  changed();

  return () => observer.disconnect();
};

const useChartColours = (): ChartColours => useSyncExternalStore(
  subscribe,
  () => cache,
  () => FALLBACK,
);

export default useChartColours;

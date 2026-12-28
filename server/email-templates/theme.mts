// the design system as a mail client can see it: literal values copied out of
// static/styles/_tokens.scss, because no inbox resolves a custom property. **the only place in the
// tree allowed to hold a colour outside that file**: don't put a hex in a template, and keep the
// names the tokens' own

export interface MailTheme {
  bg: string;
  ink: string;
  chrome: string;
  muted: string;
  accent: string;
  accentText: string;
  rule: string;
}

export const light: MailTheme = {
  bg: '#f3f2f2',
  ink: '#201f1d',
  chrome: '#605d5d',
  muted: '#7d7979',
  accent: '#b68235',
  accentText: '#7d5411',
  // --tt-rule flattened onto the ground above: a client that cannot composite an alpha channel
  // would otherwise draw the hairline black
  rule: '#d1d0d0',
};

// for the prefers-color-scheme block, which Apple Mail and Outlook honour. Gmail ignores it and
// inverts the page its own way
export const dark: MailTheme = {
  bg: '#1a1918',
  ink: '#f3f2f2',
  chrome: '#bab6b6',
  muted: '#9b9797',
  accent: '#e1ad66',
  // --tt-accent-text is the accent itself on a dark ground
  accentText: '#e1ad66',
  rule: 'rgba(243, 242, 242, 0.14)',
};

// Inter with the fallbacks a mail client is likely to actually have
export const font = '\'Inter\',system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif';

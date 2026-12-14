// the design system as a mail client can see it: literal values, because there is no
// stylesheet of ours in an inbox and no client resolves a custom property. every one of these
// is a token from static/styles/_tokens.scss copied across, and **this is the only place in
// the tree allowed to hold a colour outside that file** — the rule used to be "grep the hex",
// and forty-one of them written into three templates is what made it a rule worth removing.
//
// the templates take these as data, so a token that changes here changes in both messages and
// in both halves of the theme at once. keep the names the tokens' own.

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
  // --tt-rule is rgba(32, 31, 29, 0.16), flattened onto the ground above: a client that
  // cannot composite an alpha channel would otherwise draw the hairline black
  rule: '#d1d0d0',
};

// progressive enhancement and nothing more — Apple Mail and Outlook honour the
// prefers-color-scheme block this feeds, and Gmail ignores it and inverts the page its own
// way. it exists so that a client doing the honest thing is not handed a light mail to guess at
export const dark: MailTheme = {
  bg: '#1a1918',
  ink: '#f3f2f2',
  chrome: '#bab6b6',
  muted: '#9b9797',
  accent: '#e1ad66',
  // the one token whose two halves are the same colour: --tt-accent-text is the accent itself
  // on a dark ground, where on a light one it has to go down to #7d5411 to carry text
  accentText: '#e1ad66',
  rule: 'rgba(243, 242, 242, 0.14)',
};

// Inter with the fallbacks a mail client is likely to actually have. written out seven times
// across the three templates before this, which is six chances for one of them to drift
export const font = '\'Inter\',system-ui,-apple-system,\'Segoe UI\',Roboto,sans-serif';

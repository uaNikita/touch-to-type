// the app's name, and the only place it is written down for anything the browser draws — the
// page titles in constants/meta.ts, and the wordmark in components/Logo. it was spelled three ways
// at once (`touchtotype` in the logo, `Touch to type` in the titles, `touch-to-type` in
// package.json), which is what one name in one place is for. it is a module of its own rather than
// a line in meta.ts because the mail chrome imports it too, from node's side of the split, and
// meta.ts reaches the message files through an alias node cannot resolve. the one copy left is
// the `from` name in server/config/default.cjs, which the `config` package require()s as CommonJS
export const site = 'Touch to Type';

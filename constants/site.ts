// the app's name, and the only place it is written down for anything the browser draws. a module of
// its own rather than a line in meta.ts because mail imports it too, from node's side of the split,
// and meta.ts reaches the message files through an alias node cannot resolve
export const site = 'Touch to Type';

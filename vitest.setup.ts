// the store is isomorphic, and the client half of processAction writes to localStorage
// and to document.cookie. neither exists under node, and a whole dom implementation is a
// lot to install for two writes that nothing reads back — so they are stubbed here, and
// a test that wants to assert on what was written should spy on these instead
Object.assign(globalThis, {
  window: {
    localStorage: {
      getItem: () => null,
      setItem: () => {},
      removeItem: () => {},
    },
  },
  document: { cookie: '' },
});

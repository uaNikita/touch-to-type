import { Outlet, useMatches } from 'react-router';

import Header from 'components/Header';
import KeyboardNeeded from 'components/KeyboardNeeded';
import { isReadable } from 'components/KeyboardNeeded/keyboardless';

// everything but /verify and /authorization sits under the header, so it is a layout route
// rather than something each page renders for itself.
//
// the <main> is what lets a keyboard or a screen reader skip the header and land on the page,
// and it is here rather than in each page for the same reason the header is. it keeps the
// column flex the pages are written against — see `.layout > main` in the stylesheet.
//
// a page that needs typing carries the phone's notice beside it, and the stylesheet draws one of
// the two: the page on a computer, the notice on a screen with no keyboard. a page that reads
// well anywhere says so through its `handle`, and gets neither
const Layout = () => {
  const keyboardOnly = !useMatches().some(({ handle }) => isReadable(handle));

  return (
    <>
      <Header />

      <main className={keyboardOnly ? 'keyboard-only' : undefined}>
        <Outlet />

        {keyboardOnly && <KeyboardNeeded />}
      </main>
    </>
  );
};

export default Layout;

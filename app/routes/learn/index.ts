import { redirect } from 'react-router';

// the learn mode is the home page now — it is what a visitor should be doing the moment they
// arrive, and a grid of tiles pointing at it was a page in the way. this keeps the url the mode
// used to live at answering, since it is also the one a visitor would guess.
//
// a 302 rather than a 301: nothing has been indexed yet, and a permanent redirect a browser has
// cached is the hard kind to take back while the shape of the app is still moving
export const loader = () => redirect('/');

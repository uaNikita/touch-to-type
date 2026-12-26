import { useLocation } from 'react-router';

import { barePath } from 'utils/locale';

// where signing in leads back to: the page the visitor pressed *Sign in* on. it rides in the
// history entry rather than in the url, so a link from outside cannot send anybody anywhere, and
// a sign-in page opened by its own address has nowhere to go back to but the home page
interface ReturnState {
  returnTo?: string;
}

// the state for a link into sign-in or sign-up. a path is written unprefixed like every other,
// and whoever navigates puts the locale back
export const useReturnState = (): ReturnState => ({ returnTo: barePath(useLocation().pathname) });

export const useReturnTo = () => (useLocation().state as ReturnState | null)?.returnTo ?? '/';

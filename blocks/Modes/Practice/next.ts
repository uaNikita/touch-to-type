// a resource route — a loader and no component, like robotsTxt.ts — answering one text to
// practise on.
//
// it is a route of its own rather than the page's loader because the end of a run is not a
// navigation: the page asks here for the next text through useFetcher and the url stays put.
// that is also why the *first* text comes from here, so there is one code path for "give me
// something to type" instead of a loader for the first and a fetcher for the rest.
//
// `language` arrives in the query string rather than being read off the session: an anonymous
// visitor's keyboard lives in their browser and the server has no way to know it.

import { getSessionUserFromRequest } from '../../../server/controllers/api/authenticate.mts';
import { pickText } from '../../../server/queries/texts.mts';

import type { LanguageName } from 'constants/languages/types';
import type { Route } from './+types/next';

// spelled out rather than derived from constants/languages, which would pull both corpora in to
// answer a one-word question. `satisfies` is what keeps it from drifting from the type
const LANGUAGES = ['english', 'russian'] as const satisfies readonly LanguageName[];

export const loader = async ({ request }: Route.LoaderArgs) => {
  const params = new URL(request.url).searchParams;

  const asked = params.get('language');
  const exclude = params.get('exclude');

  // an unknown language is not worth a 400: it can only come from a keyboard this build does
  // not have, and english is the default everywhere else too
  const language = LANGUAGES.find(name => name === asked) ?? 'english';

  const authUser = await getSessionUserFromRequest(request);

  const text = await pickText({
    language,
    exclude: exclude !== null && /^\d+$/.test(exclude) ? Number(exclude) : null,
    userId: authUser?.id,
  });

  // null rather than a 404: a catalogue with nothing in it for this keyboard is a fact about the
  // catalogue, not a bad request, and the page says so in place
  return text ?? null;
};

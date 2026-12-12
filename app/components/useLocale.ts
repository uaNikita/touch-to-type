import { useCallback } from 'react';
import { useLocation, useNavigate, type NavigateOptions } from 'react-router';

import { localeOf, localePath } from 'utils/locale';

// read off the url rather than kept anywhere: the url is what says which language a page is in,
// on the server and in the browser alike, and it is already right on the first render
export const useLocale = () => localeOf(useLocation().pathname);

// navigate() that stays in the locale the visitor is reading
export const useLocaleNavigate = () => {
  const locale = useLocale();
  const navigate = useNavigate();

  return useCallback(
    (path: string, options?: NavigateOptions) => navigate(localePath(locale, path), options),
    [locale, navigate],
  );
};

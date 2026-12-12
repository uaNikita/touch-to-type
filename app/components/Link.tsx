import { Link as RouterLink, type LinkProps } from 'react-router';

import { localePath } from 'utils/locale';

import { useLocale } from './useLocale';

// react-router's Link, keeping the visitor in the locale they are reading: every path in the app
// is written once, unprefixed, and this is what puts /ru in front of it. a link that means to
// cross into another locale — the switcher in the footer — uses react-router's own
const Link = ({ to, ...rest }: LinkProps) => {
  const locale = useLocale();

  return <RouterLink to={typeof to === 'string' ? localePath(locale, to) : to} {...rest} />;
};

export default Link;

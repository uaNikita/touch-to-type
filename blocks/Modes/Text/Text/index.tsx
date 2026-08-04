import { data, Outlet, useParams } from 'react-router';
import _ from 'lodash';

import { copy, pageMeta } from 'constants/meta';
import { useSelector } from 'store/react';
import Loader from 'blocks/Loader';
import NotFound from 'blocks/NotFound';

import type { Route } from './+types/index';

import styles from './text.module.scss';

export const meta = (args: Route.MetaArgs) => pageMeta(args, copy.text);

// v5 wrote the constraint into the path as `:textId(\\d+)`, and when v6 dropped pattern params
// the digits check moved into the component and reported a 404 back out through a react context.
// it is a loader now, so /text/abc never renders anything and the response says 404 outright
export const loader = ({ params }: Route.LoaderArgs) => {
  if (!/^\d+$/.test(params.textId)) {
    throw data(null, { status: 404 });
  }

  return null;
};

export { default as ErrorBoundary } from 'blocks/NotFound/boundary';

const Block = () => {
  const { textId } = useParams();

  const { loaded, text } = useSelector(({ text: { entities } }) => ({
    // null until the texts arrive, which has to be told apart from a text that is
    // simply not there — the first shows a loader, the second a 404
    loaded: Boolean(entities),

    text: _.find(entities, { id: parseInt(textId!, 10) }),
  }));

  if (!loaded) {
    return <Loader className={styles.loader} size="30" />;
  }

  // the texts are the store's, not a loader's: an anonymous visitor keeps them in a cookie and
  // localStorage, so there is nothing to query. that is why an id nobody owns is rendered in
  // place rather than thrown — by the time this runs the response has already been sent
  if (!text) {
    return <NotFound />;
  }

  // the two pages under this read the text with useOutletContext<TextEntity>(), which is what a
  // layout route has in place of the props they used to be handed
  return <Outlet context={text} />;
};

export default Block;

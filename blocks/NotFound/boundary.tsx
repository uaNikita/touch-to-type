import { isRouteErrorResponse, useRouteError } from 'react-router';

import Block from './index';

// re-exported as `ErrorBoundary` by the routes whose loader can decide a url makes no sense —
// /text/abc, a race id of the wrong length. react-router renders it in place of that route, so
// the header and the footer above it stay where they are. anything that is not a 404 is not ours
// to draw: it goes on up to the framework's own boundary, which is what answers 500
const ErrorBoundary = () => {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <Block />;
  }

  throw error;
};

export default ErrorBoundary;

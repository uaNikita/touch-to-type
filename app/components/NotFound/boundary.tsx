import { isRouteErrorResponse, useRouteError } from 'react-router';

import NotFound from './index';

// re-exported as `ErrorBoundary` by a route whose loader can decide a url makes no sense, as /kit
// does outside development. react-router renders it in place of that route, so the header and the
// footer above it stay where they are. anything that is not a 404 goes on up to the framework's own
// boundary, which is what answers 500
const ErrorBoundary = () => {
  const error = useRouteError();

  if (isRouteErrorResponse(error) && error.status === 404) {
    return <NotFound />;
  }

  throw error;
};

export default ErrorBoundary;

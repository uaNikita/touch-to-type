import { useLocation } from 'react-router-dom';

import { getMeta } from 'constants/meta';

// the one place that renders <title>. react 19 hoists every title it finds and does
// not deduplicate them, so a second component doing this would leave two in <head>.
// absolute urls — canonical, og:url — are built by the server shell instead: the
// public origin is a deployment fact the client bundle has no business knowing, and
// hydration cannot then disagree about it
const Block = () => {
  const { pathname } = useLocation();
  const { title, description } = getMeta(pathname);

  return (
    <>
      <title>{title}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
    </>
  );
};

export default Block;

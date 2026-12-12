import { useLocation } from 'react-router';
import classNames from 'classnames';
import type { ReactNode } from 'react';

import { barePath } from 'utils/locale';

import Link from './Link';

interface NavLinkProps {
  children?: ReactNode;
  className?: string;
  activeClassName?: string;
  to: string;
}

// deliberately not react-router's NavLink: that one always renders an anchor, and the
// point here is that the section you are already in is a span you cannot click. v6
// also dropped activeClassName, so the prop is ours now and keeps its old meaning
const NavLink = (props: NavLinkProps) => {
  const {
    children,
    className,
    activeClassName,
    to,
  } = props;

  const { pathname } = useLocation();

  // the match has to end on a segment boundary, not just on a prefix: `/` is a section of its
  // own now (the learn mode), and a bare `^/` is true of every url there is — every page would
  // draw Learn as the one you are already in. and it is the path without its locale, or every
  // page under /ru would be Learn for the same reason
  return new RegExp(`^${to}(/|$)`).test(barePath(pathname))
    ? <span className={classNames(className, activeClassName)}>{children}</span>
    : <Link className={className} to={to}>{children}</Link>;
};

export default NavLink;

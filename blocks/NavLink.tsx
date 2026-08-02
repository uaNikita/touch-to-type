import { Link, useLocation } from 'react-router-dom';
import classNames from 'classnames';
import type { ReactNode } from 'react';

interface NavLinkProps {
  children?: ReactNode;
  className?: string;
  activeClassName?: string;
  to: string;
}

// deliberately not react-router's NavLink: that one always renders an anchor, and the
// point here is that the section you are already in is a span you cannot click. v6
// also dropped activeClassName, so the prop is ours now and keeps its old meaning
const Block = (props: NavLinkProps) => {
  const {
    children,
    className,
    activeClassName,
    to,
  } = props;

  const { pathname } = useLocation();

  return new RegExp(`^${to}`).test(pathname)
    ? <span className={classNames(className, activeClassName)}>{children}</span>
    : <Link className={className} to={to}>{children}</Link>;
};

export default Block;

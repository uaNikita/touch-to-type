import classNames from 'classnames';

import styles from './loader.module.scss';

interface LoaderProps {
  className?: string;
  size?: number | string;
}

const Loader = ({ className, size }: LoaderProps) => {
  let style;

  if (size) {
    const s = parseInt(String(size), 10);

    style = {
      width: s,
      height: s,
      borderWidth: s / 10,
    };
  }

  return (
    <span className={classNames(className, styles.root)}>
      <span className={styles.loader} style={style} />
    </span>
  );
};

export default Loader;

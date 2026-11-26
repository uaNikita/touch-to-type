import styles from './save-loader.module.scss';

const SaveLoader = ({ show }: { show?: boolean }) => (
  show ? <span className={`field__wrapper_async ${styles.root}`} /> : null
);

export default SaveLoader;

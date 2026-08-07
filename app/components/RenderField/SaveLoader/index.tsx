import styles from './save-loader.module.scss';

const Block = ({ show }: { show?: boolean }) => (
  show ? <span className={`field__wrapper_async ${styles.root}`} /> : null
);

export default Block;

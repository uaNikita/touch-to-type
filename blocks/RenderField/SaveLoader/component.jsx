import styles from './save-loader.module.scss';

const Block = ({ show }) => (
  show ? <span className={`field__wrapper_async ${styles.root}`} /> : null
);

export default Block;

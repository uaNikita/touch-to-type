// `import styles from './x.module.scss'` gets the generated class names, keyed by the
// local name. the values are whatever generateScopedName in vite.config.mjs produced,
// so nothing more specific than a string is knowable here
declare module '*.module.scss' {
  const classes: Readonly<Record<string, string>>;

  export default classes;
}

// a plain stylesheet is imported for its side effect and exports nothing
declare module '*.scss';

declare module '*.css';

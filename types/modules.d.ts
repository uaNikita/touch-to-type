// eslint-plugin-jsx-a11y ships no declaration and there is no @types package for it.
// eslint.config.mjs is the only file that imports it, and only to spread one flat config
declare module 'eslint-plugin-jsx-a11y' {
  const plugin: { flatConfigs: Record<string, unknown> };

  export default plugin;
}

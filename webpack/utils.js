const path = require('path');

module.exports = {
  root: path.join(__dirname, '..'),

  // root-relative urls point into public/ and are served verbatim, so css-loader
  // must leave them alone instead of trying to resolve them as modules
  // (css-loader 5 takes the filter as a bare function; the { filter } form is 6+)
  cssUrlOptions: {
    url: url => !url.startsWith('/'),
  },

  restCssLoaders: [
    {
      loader: 'postcss-loader',
      options: {
        postcssOptions: {
          plugins: ['autoprefixer'],
        },
      },
    },
    'stylus-loader',
  ],
};

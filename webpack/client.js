const path = require('path');
const webpack = require('webpack');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CopyWebpackPlugin = require('copy-webpack-plugin');
const ImageMinimizerPlugin = require('image-minimizer-webpack-plugin');

const { root, restCssLoaders, cssUrlOptions } = require('./utils');
const AssetManifestPlugin = require('./assetManifestPlugin');

module.exports = {
  context: path.join(root),

  entry: ['@babel/polyfill', path.join(root, 'client', 'entry.jsx')],

  output: {
    path: path.join(root, 'dist'),
    publicPath: '',
    filename: 'main.js',
  },

  plugins: [
    new CopyWebpackPlugin({
      patterns: [
        // served verbatim from the output root — never goes through the bundler
        {
          from: path.resolve(root, 'public'),
          to: path.resolve(root, 'dist'),
        },
        {
          from: path.resolve(root, 'static/plugins'),
          to: path.resolve(root, 'dist/plugins'),
        },
      ],
    }),
    new MiniCssExtractPlugin(),
    new webpack.DefinePlugin({
      BROWSER: true,
    }),
    new AssetManifestPlugin(),
  ],

  optimization: {
    minimizer: [
      // keep webpack's default js/css minimizers
      '...',
      new ImageMinimizerPlugin({
        // project images only — fontawesome's sprites and svg webfonts must stay untouched
        test: /^images[\\/].*\.svg$/i,
        minimizer: {
          implementation: ImageMinimizerPlugin.svgoMinify,
          options: {
            encodeOptions: {
              multipass: true,
              plugins: ['preset-default'],
            },
          },
        },
        // assets reach the compilation through CopyWebpackPlugin, not an import
        loader: false,
      }),
    ],

    splitChunks: {
      cacheGroups: {
        vendors: {
          test: /[\\/]node_modules[\\/]/,
          chunks: 'all',
          filename: 'vendors.js',
        },
        styles: {
          test: /\.css$/,
          chunks: 'all',
          name: 'main',
        },
      },
    },
  },

  // Options affecting the normal modules
  module: {
    // A array of automatically applied loaders.
    rules: [
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        enforce: 'pre',
        use: 'eslint-loader',
      },
      {
        test: /\.jsx?$/,
        exclude: /node_modules/,
        loader: 'babel-loader',
      },
      {
        test: /^((?!module).)+styl/,
        use: [
          MiniCssExtractPlugin.loader,
          {
            loader: 'css-loader',
            options: cssUrlOptions,
          },
          ...restCssLoaders,
        ],
      },
      {
        test: /module\.styl$/,
        use: [
          MiniCssExtractPlugin.loader,
          {
            loader: 'css-loader',
            options: {
              ...cssUrlOptions,
              importLoaders: 1,
              modules: {
                localIdentName: '[name]__[local]___[hash:base64:5]',
              },
            },
          },
          ...restCssLoaders,
        ],
      },
      {
        test: /\.css$/,
        use: [
          MiniCssExtractPlugin.loader,
          {
            loader: 'css-loader',
            options: cssUrlOptions,
          },
        ],
      },
      {
        // fontawesome ships .svg webfonts next to the real ones, so match by folder too
        test: /\.(woff|woff2|ttf|eot)$|webfonts[\\/].+\.svg$/,
        loader: 'file-loader',
        options: {
          outputPath: './fonts/',
          name: '[name].[ext]',
        },
      },
      {
        test: /\.(jpg|png|svg)$/,
        exclude: /webfonts[\\/]/,
        loader: 'file-loader',
        options: {
          outputPath: './images/',
          name: '[name].[ext]',
        },
      },
    ],
  },
};

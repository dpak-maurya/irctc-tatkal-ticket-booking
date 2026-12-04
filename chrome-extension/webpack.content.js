const path = require('path');
const fs = require('fs-extra');
const { execSync } = require('child_process');
const webpack = require('webpack');
const CopyWebpackPlugin = require("copy-webpack-plugin");

// The commit this build comes from, "+" when its source has uncommitted
// changes (a lockfile touched by npm install, e.g. in the release workflow,
// doesn't count). Recorded in every booking log so it is clear which code ran.
function buildCommit() {
  try {
    const commit = execSync('git rev-parse --short HEAD', { cwd: __dirname }).toString().trim();
    const dirty = execSync('git status --porcelain -- src manifest.json ../react-app/src', { cwd: __dirname }).toString().trim() !== '';
    return `${commit}${dirty ? '+' : ''}`;
  } catch {
    return '';
  }
}


module.exports = {
  entry: {
    content: './src/scripts/user-script.js',
    // background: './src/background.js'
  },
  output: {
    // dist/ for releases; npm run build:test sets BUILD_OUT to a folder in builds/.
    path: process.env.BUILD_OUT ? path.resolve(process.env.BUILD_OUT) : path.resolve(__dirname, '../dist'),
    filename: '[name].js',
    clean: true
  },
  mode: 'production',
  module: {
    rules: [
      {
        test: /\.js$/,
        exclude: /node_modules/,
        use: {
          loader: 'babel-loader',
          options: {
            presets: ['@babel/preset-env']
          }
        }
      }
    ]
  },
  plugins: [
    new webpack.DefinePlugin({ __BUILD_COMMIT__: JSON.stringify(buildCommit()) }),
    new CopyWebpackPlugin({
      patterns: [
        { from: "manifest.json", to: "." },
        // The license travels with the extension: most people only ever get the zip.
        { from: "../LICENSE", to: "." },
        { from: "src/sw.js", to: "." }, 
        { from: "assets", to: "assets" },
        {from:"options.css", to:"."}
      ]
    })
  ]
};

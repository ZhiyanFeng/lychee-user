// Learn more https://docs.expo.dev/versions/latest/config/babel/
module.exports = function (api) {
  api.cache(true);
  return {
    // `jsxImportSource: 'nativewind'` + the `nativewind/babel` preset below
    // compile `className` props on RN primitives into StyleSheet objects at
    // build time, so Tailwind utility classes work the same way they do on
    // the web without any runtime CSS engine.
    presets: [['babel-preset-expo', { jsxImportSource: 'nativewind' }], 'nativewind/babel'],
  };
};


// apollo-upload-client 14 uses extensionless imports that extract-files 9
// exposes via a legacy directory export unsupported by newer Node releases.
const fs = require('node:fs');
const { createRequire } = require('node:module');

const apolloRequire = createRequire(require.resolve('apollo-upload-client/package.json'));
const filename = apolloRequire.resolve('extract-files/package.json');
const pkg = JSON.parse(fs.readFileSync(filename, 'utf8'));

if (pkg.version === '9.0.0' && pkg.exports?.['./public/'] === './public/') {
  let changed = false;
  for (const name of ['extractFiles', 'isExtractableFile', 'ReactNativeFile']) {
    const key = './public/' + name;
    if (!Object.hasOwn(pkg.exports, key)) {
      pkg.exports[key] = key + '.js';
      changed = true;
    }
  }

  if (changed) fs.writeFileSync(filename, JSON.stringify(pkg, null, 2) + '\n');
}

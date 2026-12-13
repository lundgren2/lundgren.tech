// Gatsby 2 can't compose the full GitHub schema (its remote Query
// collides with Gatsby's Query). The portfolio only queries githubData.viewer.
const fs = require('node:fs');
const { createRequire } = require('node:module');

const themeRequire = createRequire(require.resolve('@lundgren/gatsby-theme-lundgren-blog/package.json'));
const plugin = themeRequire.resolve('gatsby-source-graphql/gatsby-node.js');
const manifest = themeRequire('gatsby-source-graphql/package.json');
if (manifest.version === '2.14.0') {
  const marker = '/* lundgren: scope GitHub portfolio schema */';
  const original = fs.readFileSync(plugin, 'utf8');
  if (!original.includes(marker)) {
    const updated = original
      .replace('  RenameTypes\n', '  RenameTypes,\n  FilterRootFields,\n  PruneSchema\n')
      .replace(
        '  const defaultTransforms = [new StripNonQueryTransform(), new RenameTypes',
        '  ' + marker + '\n' +
          '  const githubPortfolio = url === "https://api.github.com/graphql" && fieldName === "githubData";\n' +
          '  const githubTransforms = githubPortfolio ? [\n' +
          '    new FilterRootFields((operation, field) => operation === "Query" && field === "viewer"),\n' +
          '    new PruneSchema()\n' +
          '  ] : [];\n' +
          '  const defaultTransforms = [new StripNonQueryTransform(), ...githubTransforms, new RenameTypes'
      );
    if (!updated.includes(marker) || !updated.includes('  PruneSchema\n')) {
      throw new Error('Unable to apply Gatsby GitHub schema compatibility fix');
    }
    fs.writeFileSync(plugin, updated);
  }

  // The synthetic namespace wrapper is not a GitHub Node. The actual
  // remote Query and its implementations retain their interfaces.
  const transformsFile = themeRequire.resolve('gatsby-source-graphql/transforms.js');
  const transforms = fs.readFileSync(transformsFile, 'utf8');
  const namespaceMarker = '/* lundgren: synthetic GitHub namespace */';
  if (!transforms.includes(namespaceMarker)) {
    const next = transforms.replace(
      '      name: this.typeName\n',
      '      name: this.typeName,\n' +
        '      ...(' + namespaceMarker + ' this.typeName === "GitHub" && this.fieldName === "githubData" ? { interfaces: [] } : {})\n'
    );
    if (!next.includes(namespaceMarker)) throw new Error('Unable to apply Gatsby GitHub namespace fix');
    fs.writeFileSync(transformsFile, next);
  }
}

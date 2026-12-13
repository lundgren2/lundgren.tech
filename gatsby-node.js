const fs = require('fs');
const path = require('path');

exports.onPostBuild = ({ reporter }) => {
  const homepage = path.join(__dirname, 'public', 'index.html');
  if (
    !fs.existsSync(homepage) ||
    !fs
      .readFileSync(homepage, 'utf8')
      .includes('aria-label="Portrait of Tobias Lundgren"')
  ) {
    reporter.panicOnBuild(
      'Gatsby generated the wrong homepage: the portrait is missing from public/index.html.'
    );
  }
};

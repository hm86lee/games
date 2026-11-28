const { once } = require('node:events');
const { createPreview } = require('../preview.cjs');

module.exports = async (config) => {
  const { port, hostname, pathname } = new URL(config.projects[0].use.baseURL);
  const server = createPreview({ basePath: pathname, isRelease: true });
  server.listen(Number(port), hostname);
  await once(server, 'listening');

  return () => new Promise((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
    server.closeAllConnections();
  });
};

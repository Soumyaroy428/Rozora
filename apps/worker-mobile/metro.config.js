/* global require, __dirname, module, process */
/* eslint-disable @typescript-eslint/no-require-imports */
const { getDefaultConfig } = require('expo/metro-config');
const fs = require('fs');
const path = require('path');

const projectRoot = __dirname;
const monorepoRoot = path.resolve(projectRoot, '../..');

const config = getDefaultConfig(projectRoot);
config.watchFolders = [monorepoRoot];
// Gradle's `expo export:embed` resolves `--entry-file` relative to unstable_serverRoot,
// whereas `expo start` requests `/apps/worker-mobile/index.bundle` from monorepoRoot.
if (process.argv.some((arg) => arg.includes('export:embed'))) {
  config.server = {
    ...config.server,
    unstable_serverRoot: projectRoot,
  };
}
config.resolver.nodeModulesPaths = [
  path.resolve(projectRoot, 'node_modules'),
  path.resolve(monorepoRoot, 'node_modules'),
];
config.resolver.unstable_enableSymlinks = true;

// Prevent monorepo web dependencies (e.g. react@19.3.1) from being pulled into
// worker-mobile alongside react@19.0.0, which triggers invalid-hook-call errors.
const appOrigin = path.join(projectRoot, 'package.json');
// query-string@8 only exposes `export default queryString`, whereas expo-router@5
// calls `require('query-string').stringify(...)`; resolve directly to base.js.
const queryStringBase = path.join(projectRoot, 'node_modules', 'query-string', 'base.js');
const queryStringBaseReal = fs.existsSync(queryStringBase)
  ? fs.realpathSync(queryStringBase)
  : null;
const defaultResolveRequest = config.resolver.resolveRequest;
config.resolver.resolveRequest = (context, moduleName, platform) => {
  const resolve = defaultResolveRequest ?? context.resolveRequest;
  if (moduleName === 'react' || moduleName.startsWith('react/')) {
    return resolve({ ...context, originModulePath: appOrigin }, moduleName, platform);
  }
  if (moduleName === 'query-string' && queryStringBaseReal) {
    return { type: 'sourceFile', filePath: queryStringBaseReal };
  }
  return resolve(context, moduleName, platform);
};

module.exports = config;

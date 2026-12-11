/* global require, __dirname, module, process */
/* eslint-disable @typescript-eslint/no-require-imports */
const { getDefaultConfig } = require('expo/metro-config');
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

module.exports = config;

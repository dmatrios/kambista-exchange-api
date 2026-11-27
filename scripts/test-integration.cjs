const { spawnSync } = require('node:child_process');

const result = spawnSync(
  process.execPath,
  [
    '--experimental-vm-modules',
    './node_modules/jest/bin/jest.js',
    '--config',
    './test/jest-integration.json',
    '--runInBand',
  ],
  {
    stdio: 'inherit',
    env: {
      ...process.env,
      MONGODB_TEST_URI: process.env.MONGODB_TEST_URI || process.env.MONGODB_URI,
    },
  },
);

process.exit(result.status ?? 1);

import type { Config } from 'jest';

const config: Config = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  rootDir: '.',
  testRegex: '.*\\.e2e-spec\\.ts$',
  transform: {
    '^.+\\.ts$': ['ts-jest', { tsconfig: 'tsconfig.spec.json' }],
    '^.+\\.js$': '<rootDir>/test/esm-js-transformer.cjs',
  },
  transformIgnorePatterns: ['node_modules[/\\\\](?!(@nestjs|load-esm|file-type|jose)[/\\\\])'],
  setupFiles: ['<rootDir>/test/setup-test-env.ts'],
  testEnvironment: 'node',
};

export default config;

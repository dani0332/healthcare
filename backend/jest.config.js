/** @type {import('jest').Config} */
module.exports = {
  moduleFileExtensions: ['js', 'json', 'ts'],
  preset: 'ts-jest',
  rootDir: '.',
  roots: ['<rootDir>/src'],
  testEnvironment: 'node',
  testMatch: ['**/*.spec.ts', '**/*.test.ts', '**/*.integration-spec.ts'],
  transform: {
    '^.+\\.ts$': [
      'ts-jest',
      {
        diagnostics: {
          ignoreCodes: [151002],
        },
        tsconfig: {
          module: 'Node16',
          moduleResolution: 'node16',
          target: 'ES2021',
          esModuleInterop: true,
          types: ['node', 'jest'],
        },
      },
    ],
  },
};

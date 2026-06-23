import type { RcFile } from 'syncpack'

export default {
  sortFirst: [
    '$schema',
    'name',
    'description',
    'version',
    'private',
    'author',
    'license',
    'type',
    'main',
    'files',
    'imports',
    'exports',
    'lint-staged',
    'workspaces',
    'scripts',
    'engines',
    'packageManager',
    'catalog',
  ],
  sortPackages: true,
  minimumReleaseAge: 10080,
  customTypes: {
    engines: {
      strategy: 'versionsByName',
      path: 'engines',
    },
    packageManager: {
      strategy: 'name@version',
      path: 'packageManager',
    },
  },
  dependencyGroups: [],
  versionGroups: [
    {
      label: 'Default Bun catalog dependencies use the default Bun catalog',
      dependencies: ['zod'],
      policy: 'catalog',
    },
    {
      dependencies: ['bun', '@types/bun'],
      preferVersion: 'highestSemver',
    },
    {
      label: 'Sync all dependencies',
      dependencyTypes: ['prod', 'dev'],
    },
    {
      label: 'Local workspace dependencies',
      dependencyTypes: ['prod', 'dev'],
      dependencies: ['$LOCAL'],
      pinVersion: 'workspace:*',
    },
  ],
  semverGroups: [
    {
      dependencyTypes: ['!engines', '!peer'],
      range: '',
    },
    {
      dependencyTypes: ['engines', 'peer'],
      range: '^',
    },
  ],
} satisfies RcFile

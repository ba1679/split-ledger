import type { SplittingModuleDependencies } from '../splitting/dependencies.js';

/** Web consent and connection management use the existing browser session. */
export type ConnectionDependencies = Pick<
  SplittingModuleDependencies,
  'app' | 'db' | 'auth' | 'config'
>;

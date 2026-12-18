import type { SplittingModuleDependencies } from '../splitting/dependencies.js';

export type LedgerScope = 'ledger.read' | 'ledger.write';

/** Resolved from an active grant, never from tool arguments. */
export interface McpActor {
  readonly actorId: string;
  readonly connectionId: string;
  readonly scopes: ReadonlySet<LedgerScope>;
}

export interface McpDependencies extends Pick<SplittingModuleDependencies, 'app' | 'db' | 'hooks'> {
  readonly authenticate: (bearer: string) => Promise<McpActor>;
}

export type GrantLookup = (token: string) => Promise<
  | {
      actorId: string;
      connectionId: string;
      scopes: LedgerScope[];
      audience: string;
      expiresAt: Date;
      revokedAt: Date | null;
    }
  | undefined
>;

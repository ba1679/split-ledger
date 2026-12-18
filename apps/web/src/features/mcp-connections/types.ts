import type { Account } from '../../api/index.js';
import type { LocalizedMessages } from '../../i18n/types.js';

export const consentPath = '/connections/consent';

export type LedgerScope = 'ledger.read' | 'ledger.write';

export type ScopeMessages = LocalizedMessages<Record<LedgerScope, string>>;

interface ClaudePermissions {
  service: 'claude';
  scopes: LedgerScope[];
}

export interface ConsentView extends ClaudePermissions {
  account: Account;
}

export interface ActiveConnection extends ClaudePermissions {
  id: string;
}

export interface ConnectionStatus {
  id: string;
  state: 'active' | 'revoked' | 'expired';
}

export const connectionsPath = '/settings/connections';

import { randomBytes } from 'node:crypto';
import { oauthProvider } from '@better-auth/oauth-provider';
import { jwt } from 'better-auth/plugins';

export function oauthTestOptions() {
  return {
    baseURL: 'https://ledger.test',
    secret: randomBytes(32).toString('hex'),
    disabledPaths: ['/token'],
    logger: { disabled: true },
    plugins: [
      jwt({ disableSettingJwtHeader: true }),
      oauthProvider({ loginPage: '/', consentPage: '/connections/consent' }),
    ],
  };
}

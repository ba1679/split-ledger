import { expect, request } from '@playwright/test';
import { registerGoogleCode } from '../google.js';
import { seedIdentity, SESSION_COOKIE } from '../seed.js';
import type { Identity, LedgerWorld } from '../world.js';

export async function startGoogleSession(
  world: LedgerWorld,
  label: string,
  profile?: Pick<Identity, 'name' | 'email'>,
): Promise<Identity> {
  const identity = { ...(await seedIdentity(world, label)), ...profile };
  const origin = world.get<string>('webOrigin');
  const client = await request.newContext({ baseURL: world.origin });
  try {
    const initiation = await client.post('/api/auth/sign-in/social', {
      headers: { origin },
      data: { provider: 'google', callbackURL: `${origin}/trips` },
    });
    expect(initiation.status()).toBe(200);

    const authorization = new URL((await initiation.json()).url);
    const callback = new URL(authorization.searchParams.get('redirect_uri')!);
    callback.searchParams.set('state', authorization.searchParams.get('state')!);
    callback.searchParams.set('code', registerGoogleCode(identity, authorization));

    const result = await client.get(callback.pathname + callback.search, { maxRedirects: 0 });
    expect(result.status()).toBe(302);
    expect(result.headers().location).toBe(`${origin}/trips`);
    const cookies = await result.headersArray();
    const session = cookies.find(
      ({ name, value }) =>
        name.toLowerCase() === 'set-cookie' && value.startsWith(`${SESSION_COOKIE}=`),
    );
    expect(session).toBeDefined();
    const me = await client.get('/api/me');
    expect(me.status()).toBe(200);
    expect(await me.json()).toEqual({ id: identity.id, name: identity.name });

    return { ...identity, cookie: session!.value.split(';', 1)[0]! };
  } finally {
    await client.dispose();
  }
}

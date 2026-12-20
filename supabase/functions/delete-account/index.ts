// @ts-nocheck
// Supabase Edge Function, executed by Deno rather than the React Native compiler.
// JWT verification must remain enabled. The caller's identity is also checked
// with Supabase Auth; a caller-supplied user ID is never accepted.
import { createClient } from 'npm:@supabase/supabase-js@2';
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from 'npm:jose@6';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const BUCKET = 'apollo-progress-photos';
const APPLE_KEYS = createRemoteJWKSet(new URL('https://appleid.apple.com/auth/keys'));

function reply(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}
function config(name) {
  const value = Deno.env.get(name);
  if (!value) throw new Error('Missing configuration');
  return value;
}

async function revokeApple(code, expectedSubject) {
  const clientId = config('APPLE_CLIENT_ID');
  const keyId = config('APPLE_KEY_ID');
  const teamId = config('APPLE_TEAM_ID');
  const privateKey = config('APPLE_PRIVATE_KEY').replace(/\\n/g, '\n');
  const key = await importPKCS8(privateKey, 'ES256');
  const secret = await new SignJWT({})
    .setProtectedHeader({ alg: 'ES256', kid: keyId })
    .setIssuer(teamId).setSubject(clientId).setAudience('https://appleid.apple.com')
    .setIssuedAt().setExpirationTime('5m').sign(key);

  const exchange = await fetch('https://appleid.apple.com/auth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, code, grant_type: 'authorization_code' }),
    signal: AbortSignal.timeout(15000),
  });
  if (!exchange.ok) throw new Error('Apple code exchange failed');
  const tokens = await exchange.json();
  if (typeof tokens.id_token !== 'string') throw new Error('Missing Apple identity');
  const { payload } = await jwtVerify(tokens.id_token, APPLE_KEYS, {
    issuer: 'https://appleid.apple.com', audience: clientId, algorithms: ['RS256'],
  });
  if (payload.sub !== expectedSubject) throw new Error('Apple account mismatch');
  const token = typeof tokens.refresh_token === 'string' ? tokens.refresh_token : tokens.access_token;
  if (typeof token !== 'string') throw new Error('Missing Apple token');

  const revoke = await fetch('https://appleid.apple.com/auth/revoke', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId, client_secret: secret, token,
      token_type_hint: typeof tokens.refresh_token === 'string' ? 'refresh_token' : 'access_token' }),
    signal: AbortSignal.timeout(15000),
  });
  if (!revoke.ok) throw new Error('Apple revocation failed');
}

// Traverse only the caller's folder; use the Storage API, not raw SQL deletes.
async function listPaths(storage, prefix, depth = 0) {
  if (depth > 20) throw new Error('Unexpected nested storage path');
  const result = [];
  for (let offset = 0; ;) {
    const { data, error } = await storage.list(prefix, {
      limit: 100, offset, sortBy: { column: 'name', order: 'asc' },
    });
    if (error) throw error;
    if (!data?.length) break;
    for (const row of data) {
      if (typeof row.name !== 'string' || row.name.includes('/') || row.name === '..' || row.name === '.') throw new Error('Invalid storage name');
      const path = prefix + '/' + row.name;
      if (row.id) result.push(path);
      else result.push(...await listPaths(storage, path, depth + 1));
    }
    if (data.length < 100) break;
    offset += data.length;
  }
  return result;
}

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
  if (request.method !== 'POST') return reply({ ok: false, code: 'METHOD' }, 405);

  let admin;
  let userId;
  let lockId;
  try {
    const match = request.headers.get('Authorization')?.match(/^Bearer ([^\s]+)$/i);
    if (!match) return reply({ ok: false, code: 'UNAUTHORIZED' }, 401);
    admin = createClient(config('SUPABASE_URL'), config('SUPABASE_SERVICE_ROLE_KEY'), {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data, error } = await admin.auth.getUser(match[1]);
    if (error || !data.user?.id) return reply({ ok: false, code: 'UNAUTHORIZED' }, 401);
    userId = data.user.id;
    let body;
    try { body = await request.json(); } catch { return reply({ ok: false, code: 'CONFIRMATION' }, 400); }
    if (body?.confirmation !== 'DELETE') return reply({ ok: false, code: 'CONFIRMATION' }, 400);

    const apple = data.user.identities?.find(identity => identity.provider === 'apple');
    const appleLinked = !!apple || data.user.app_metadata?.providers?.includes('apple') || data.user.app_metadata?.provider === 'apple';
    // Prevent concurrent destructive requests for the same account. Recover a
    // lock left by a terminated Edge Function after 15 minutes.
    const expired = await admin.from('apollo_account_deletion_locks').delete()
      .eq('user_id', userId).lt('created_at', new Date(Date.now() - 15 * 60000).toISOString());
    if (expired.error) throw expired.error;
    const candidate = crypto.randomUUID();
    const acquired = await admin.from('apollo_account_deletion_locks').insert({ user_id: userId, request_id: candidate });
    if (acquired.error?.code === '23505') return reply({ ok: false, code: 'IN_PROGRESS' }, 409);
    if (acquired.error) throw acquired.error;
    lockId = candidate;

    let appleManualRequired = false;
    if (appleLinked) {
      if (body.appleManual === true) {
        // Existing accounts may not have a revocation token; deletion must
        // remain possible. The client explicitly explains manual revocation.
        appleManualRequired = true;
      } else {
        const code = body.appleCode;
        const subject = apple?.identity_data?.sub;
        if (typeof code !== 'string' || code.length > 4096 || typeof subject !== 'string') {
          return reply({ ok: false, code: 'APPLE_AUTH_REQUIRED' }, 400);
        }
        try { await revokeApple(code, subject); }
        catch { return reply({ ok: false, code: 'APPLE_REVOKE_FAILED' }, 502); }
      }
    }

    const storage = admin.storage.from(BUCKET);
    const paths = await listPaths(storage, userId);
    for (let offset = 0; offset < paths.length; offset += 100) {
      const { error: removeError } = await storage.remove(paths.slice(offset, offset + 100));
      if (removeError) throw removeError;
    }
    if ((await listPaths(storage, userId)).length) throw new Error('Photo cleanup incomplete');

    // All verified user tables (including schedule migration) cascade from
    // auth.users; curated content is intentionally not affected.
    const { error: deleteError } = await admin.auth.admin.deleteUser(userId, false);
    if (deleteError) throw deleteError;
    return reply({ ok: true, appleManualRequired });
  } catch {
    // Never log tokens, private photo paths or other personal information.
    console.error('Apollo account deletion failed.');
    return reply({ ok: false, code: 'DELETE_FAILED' }, 500);
  } finally {
    if (admin && userId && lockId) {
      try { await admin.from('apollo_account_deletion_locks').delete().eq('user_id', userId).eq('request_id', lockId); }
      catch { /* The expiring guard allows a later retry. */ }
    }
  }
});

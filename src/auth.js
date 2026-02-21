// Module-level cache — survives across requests within the same worker instance.
// IMS tokens are valid for 24h; we refresh 5 minutes before expiry.
let cachedToken = null;
let tokenExpiry = 0;

/**
 * Returns a valid IMS access token, fetching a fresh one only when needed.
 * CLIENT_ID and CLIENT_SECRET are injected via Cloudflare Worker secrets (env).
 *
 * @param {object} env - Cloudflare Worker environment bindings
 * @returns {Promise<string>} access_token
 */
export async function getToken(env) {
  const now = Date.now();
  const fiveMinutes = 5 * 60 * 1000;

  if (cachedToken && now < tokenExpiry - fiveMinutes) {
    return cachedToken;
  }

  const body = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: env.CLIENT_ID,
    client_secret: env.CLIENT_SECRET,
    scope: env.IMS_SCOPE,
  });

  const resp = await fetch(env.IMS_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });

  if (!resp.ok) {
    throw new Error(`IMS token request failed: ${resp.status} ${resp.statusText}`);
  }

  const data = await resp.json();
  cachedToken = data.access_token;
  // expires_in is in seconds
  tokenExpiry = now + data.expires_in * 1000;

  return cachedToken;
}

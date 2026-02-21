/**
 * Trigger a Franklin Admin API action (preview or publish).
 * URL pattern: https://admin.hlx.page/{action}/{owner}/{repo}/{ref}/{path}
 *
 * @param {string} adminUrl - base URL, e.g. https://admin.hlx.page
 * @param {'preview'|'live'} action - 'preview' or 'live' (publish)
 * @param {string} owner - GitHub org / owner
 * @param {string} repo - GitHub repo name
 * @param {string} ref - branch, e.g. "main"
 * @param {string} path - content path, must start with /
 * @param {string} token
 * @returns {Promise<object>}
 */
async function adminAction(adminUrl, action, owner, repo, ref, path, token) {
  const url = `${adminUrl}/${action}/${owner}/${repo}/${ref}${path}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
  });

  if (!resp.ok) {
    throw new Error(`Franklin ${action} failed: ${resp.status} ${resp.statusText} — ${url}`);
  }

  return resp.json().catch(() => ({ ok: true }));
}

/**
 * Preview a page or document via Franklin Admin API.
 */
export function preview(adminUrl, owner, repo, ref, path, token) {
  return adminAction(adminUrl, 'preview', owner, repo, ref, path, token);
}

/**
 * Publish (live) a page or document via Franklin Admin API.
 */
export function publish(adminUrl, owner, repo, ref, path, token) {
  return adminAction(adminUrl, 'live', owner, repo, ref, path, token);
}

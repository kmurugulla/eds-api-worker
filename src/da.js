/**
 * Fetch the full source JSON from DA.
 *
 * @param {string} baseUrl - e.g. https://admin.da.live
 * @param {string} filePath - e.g. myorg/mysite/path/to/file.json
 * @param {string} token
 * @returns {Promise<object>} parsed JSON
 */
export async function getFile(baseUrl, filePath, token) {
  const url = `${baseUrl}/source/${filePath}`;
  const resp = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });

  if (resp.status === 404) return null;

  if (!resp.ok) {
    throw new Error(`DA GET failed: ${resp.status} ${resp.statusText} — ${url}`);
  }

  return resp.json();
}

/**
 * Merge newRows into a named sheet of a DA multi-sheet JSON file and POST it back.
 * Other sheets in the file are left untouched.
 *
 * Merge strategy: rows are matched by keyField. Matching rows are updated in-place;
 * non-matching rows are appended.
 *
 * @param {string} baseUrl - e.g. https://admin.da.live
 * @param {string} filePath - e.g. myorg/mysite/path/to/file.json
 * @param {string} sheetName - the sheet key to update (e.g. "users")
 * @param {Array<object>} newRows - rows to merge in
 * @param {string} keyField - field name used to match existing rows (e.g. "Email")
 * @param {string} token
 * @returns {Promise<object>}
 */
export async function updateSheet(baseUrl, filePath, sheetName, newRows, keyField, token) {
  // existing is null when the file doesn't exist yet — we'll create it from scratch
  const existing = await getFile(baseUrl, filePath, token) ?? {};

  const existingRows = existing[sheetName]?.data ?? [];
  const merged = [...existingRows];

  for (const row of newRows) {
    const idx = merged.findIndex((r) => r[keyField] === row[keyField]);
    if (idx >= 0) {
      // Update existing row in-place
      merged[idx] = { ...merged[idx], ...row };
    } else {
      merged.push(row);
    }
  }

  const payload = {
    ...existing,
    ':version': existing[':version'] ?? 3,
    ':type': existing[':type'] ?? 'multi-sheet',
    ':names': existing[':names'] ?? [sheetName],
    [sheetName]: {
      total: merged.length,
      limit: merged.length,
      offset: 0,
      data: merged,
    },
  };

  const formData = new FormData();
  formData.set('data', new Blob([JSON.stringify(payload)], { type: 'application/json' }));

  const url = `${baseUrl}/source/${filePath}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!resp.ok) {
    throw new Error(`DA POST failed: ${resp.status} ${resp.statusText} — ${url}`);
  }

  // DA source API returns 200/204 with varying bodies
  return resp.json().catch(() => ({ ok: true }));
}

/**
 * Create or overwrite an HTML document in DA.
 *
 * @param {string} baseUrl - e.g. https://admin.da.live
 * @param {string} filePath - e.g. myorg/mysite/articles/hello-world.html
 * @param {string} html - raw HTML string
 * @param {string} token
 * @returns {Promise<object>} DA response with editUrl, previewUrl, liveUrl
 */
export async function createDoc(baseUrl, filePath, html, token) {
  const formData = new FormData();
  formData.set('data', new Blob([html], { type: 'text/html' }));

  const url = `${baseUrl}/source/${filePath}`;
  const resp = await fetch(url, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body: formData,
  });

  if (!resp.ok) {
    throw new Error(`DA doc create failed: ${resp.status} ${resp.statusText} — ${url}`);
  }

  return resp.json().catch(() => ({ ok: true }));
}

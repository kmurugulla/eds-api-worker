import { getToken } from './auth.js';
import { updateSheet, createDoc } from './da.js';
import { preview, publish } from './franklin.js';

// --- Helpers ---

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function errorResponse(message, status = 400) {
  return jsonResponse({ error: message }, status);
}

/**
 * Validate that all required fields are present in a parsed request body.
 * Returns a string describing the first missing field, or null if all present.
 */
function missingField(body, ...fields) {
  for (const field of fields) {
    if (body[field] === undefined || body[field] === null || body[field] === '') {
      return field;
    }
  }
  return null;
}

// --- Route handlers ---

/**
 * POST /da/sheet/update
 *
 * Body:
 * {
 *   "org": "myorg",
 *   "site": "mysite",
 *   "path": "/path/to/file.json",   // relative path within the site
 *   "sheet": "users",               // which sheet to update
 *   "keyField": "Email",            // field used to match existing rows
 *   "rows": [{ ... }, ...]          // rows to merge in
 * }
 */
async function handleSheetUpdate(request, env) {
  const body = await request.json();
  const missing = missingField(body, 'org', 'site', 'path', 'sheet', 'keyField', 'rows');
  if (missing) return errorResponse(`Missing required field: ${missing}`);
  if (!Array.isArray(body.rows)) return errorResponse('"rows" must be an array');

  const { org, site, path, sheet, keyField, rows } = body;
  // Normalise path — strip leading slash before building filePath
  const filePath = `${org}/${site}/${path.replace(/^\//, '')}`;

  const token = await getToken(env);
  const result = await updateSheet(env.DA_BASE_URL, filePath, sheet, rows, keyField, token);

  return jsonResponse({ ok: true, result });
}

/**
 * POST /da/doc/create
 *
 * Body:
 * {
 *   "org":  "myorg",
 *   "site": "mysite",
 *   "path": "/articles/hello-world.html",  // must include .html extension
 *   "html": "<html><body>...</body></html>"
 * }
 */
async function handleDocCreate(request, env) {
  const body = await request.json();
  const missing = missingField(body, 'org', 'site', 'path', 'html');
  if (missing) return errorResponse(`Missing required field: ${missing}`);

  const { org, site, path, html } = body;
  const filePath = `${org}/${site}/${path.replace(/^\//, '')}`;

  const token = await getToken(env);
  const result = await createDoc(env.DA_BASE_URL, filePath, html, token);

  return jsonResponse({ ok: true, result });
}

/**
 * POST /franklin/preview
 * POST /franklin/publish
 *
 * Body:
 * {
 *   "owner": "github-org",
 *   "repo":  "github-repo",
 *   "path":  "/path/to/content",   // must start with /
 *   "ref":   "main"                // optional, defaults to "main"
 * }
 */
async function handleFranklinAction(action, request, env) {
  const body = await request.json();
  const missing = missingField(body, 'owner', 'repo', 'path');
  if (missing) return errorResponse(`Missing required field: ${missing}`);

  const { owner, repo, path, ref = 'main' } = body;
  const token = await getToken(env);

  const fn = action === 'preview' ? preview : publish;
  const result = await fn(env.FRANKLIN_ADMIN_URL, owner, repo, ref, path, token);

  return jsonResponse({ ok: true, result });
}

// --- Main fetch handler ---

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);

    // Guard incoming requests with an API key when WORKER_API_KEY secret is set.
    // Skip check for the health endpoint so monitoring tools don't need a key.
    if (env.WORKER_API_KEY && pathname !== '/health') {
      if (request.headers.get('X-API-Key') !== env.WORKER_API_KEY) {
        return errorResponse('Unauthorized', 401);
      }
    }

    try {
      if (request.method === 'POST' && pathname === '/da/sheet/update') {
        return handleSheetUpdate(request, env);
      }

      if (request.method === 'POST' && pathname === '/da/doc/create') {
        return handleDocCreate(request, env);
      }

      if (request.method === 'POST' && pathname === '/franklin/preview') {
        return handleFranklinAction('preview', request, env);
      }

      if (request.method === 'POST' && pathname === '/franklin/publish') {
        return handleFranklinAction('publish', request, env);
      }

      if (request.method === 'GET' && pathname === '/health') {
        return jsonResponse({ ok: true });
      }

      return errorResponse('Not found', 404);
    } catch (err) {
      // Surface the error message but don't leak stack traces
      return errorResponse(err.message, 500);
    }
  },
};

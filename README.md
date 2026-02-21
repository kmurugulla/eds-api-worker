# eds-api-worker

Cloudflare Worker that acts as a backend proxy for writing content to DA (Document Authoring) and triggering preview/publish via the Franklin Admin API.

## Endpoints

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/da/sheet/update` | Merge rows into a DA multi-sheet JSON file (creates file if missing) |
| `POST` | `/da/doc/create` | Create or overwrite an HTML document in DA |
| `POST` | `/franklin/preview` | Trigger Franklin preview |
| `POST` | `/franklin/publish` | Trigger Franklin publish |
| `GET` | `/health` | Sanity check |

All endpoints (except `/health`) require the header `X-API-Key: <WORKER_API_KEY>`.

---

## Deploy

### Prerequisites

- Node.js 18+
- A Cloudflare account
- An Adobe IMS client credential (client_id + client_secret) with `aem.frontend.all` scope

#### Obtaining Adobe IMS Credentials

1. Go to [Adobe Developer Console](https://developer.adobe.com/console)
2. Create a new project (or select an existing one)
3. Click **Add API** and select **EDS API** (Edge Delivery Services API)
4. Choose **OAuth Server-to-Server** credential type
5. Copy the **Client ID** and **Client Secret** — you'll use these as `CLIENT_ID` and `CLIENT_SECRET`

**Important:** The technical account email associated with these credentials must have write permissions to the targeted DA project. Without proper permissions, API calls will return `403 Forbidden`. Grant access in DA by adding the technical account email to your project's collaborators.

### 1. Install dependencies

```bash
npm install
```

### 2. Set secrets in Cloudflare

```bash
npx wrangler secret put CLIENT_ID
npx wrangler secret put CLIENT_SECRET
npx wrangler secret put WORKER_API_KEY
```

### 3. Deploy

```bash
npm run deploy
```

### Local development

Create a `.dev.vars` file (gitignored):

```
CLIENT_ID=your-client-id
CLIENT_SECRET=your-client-secret
WORKER_API_KEY=your-local-key
```

Then run:

```bash
npm run dev
```

---

## Usage Examples

### Update / create a DA sheet

Merges rows into a named sheet. Rows are matched by `keyField`; unmatched rows are appended. Creates the file if it doesn't exist.

```bash
curl -X POST https://<worker-url>/da/sheet/update \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <WORKER_API_KEY>" \
  -d '{
    "org": "kmurugulla",
    "site": "brightpath",
    "path": "/users/users.json",
    "sheet": "users",
    "keyField": "Email",
    "rows": [
      { "Email": "jane@example.com", "First Name": "Jane", "Last Name": "Doe" }
    ]
  }'
```

### Create / overwrite an HTML document in DA

```bash
curl -X POST https://<worker-url>/da/doc/create \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <WORKER_API_KEY>" \
  -d '{
    "org": "kmurugulla",
    "site": "brightpath",
    "path": "/articles/hello-world.html",
    "html": "<html><body><h1>Hello World</h1></body></html>"
  }'
```

### Preview

```bash
curl -X POST https://<worker-url>/franklin/preview \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <WORKER_API_KEY>" \
  -d '{
    "owner": "kmurugulla",
    "repo": "brightpath",
    "ref": "main",
    "path": "/articles/hello-world"
  }'
```

### Publish

```bash
curl -X POST https://<worker-url>/franklin/publish \
  -H "Content-Type: application/json" \
  -H "X-API-Key: <WORKER_API_KEY>" \
  -d '{
    "owner": "kmurugulla",
    "repo": "brightpath",
    "ref": "main",
    "path": "/articles/hello-world"
  }'
```

### Health check

```bash
curl https://<worker-url>/health
```

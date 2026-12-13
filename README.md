# @weeumson/n8n-nodes-gather

Unofficial [n8n](https://n8n.io/) community node for **Gather 2.0 Smart Objects** (webhook objects).

This package is **not affiliated with, endorsed by, or sponsored by Gather Presence, Inc.** It is a Weeumson community integration that signs and POSTs [Standard Webhooks](https://www.standardwebhooks.com/) v1 events to a Smart Object URL.

## What it does

Each Gather Smart Object has its own HTTPS webhook URL and `whsec_…` signing secret (from the object menu in Gather). There is **no space-wide token**. Create **one n8n credential per Smart Object**, then use the **Gather Smart Object** node to ping the object or update info, color, switch, counter, status, signal, and activity feed state.

Official conceptual reference: [Smart Objects reference](https://github.com/gathertown/webhook-objects/blob/main/docs/reference.md)  
Gather help article: [Smart Objects (Webhook Objects)](https://support.help.gather.town/articles/1914828565-smart-objects)  
Typed sender (optional, outside n8n): [`@gathertown/webhook-object-sdk`](https://www.npmjs.com/package/@gathertown/webhook-object-sdk)

## Install in n8n

### Community Nodes (recommended)

1. In n8n: **Settings → Community Nodes → Install**
2. Enter `@weeumson/n8n-nodes-gather`
3. Accept the prompt and restart if n8n asks you to

### Manual / self-hosted

```bash
cd ~/.n8n
npm install @weeumson/n8n-nodes-gather
```

Or set `N8N_CUSTOM_EXTENSIONS` to a folder that contains this package (built `dist/`), then restart n8n.

For local development from a clone:

```bash
npm install
npm run build
# point n8n custom extensions at this directory, or npm link into your n8n install
```

## Credentials

**Credential name:** Gather Smart Object API

| Field | Required | Notes |
| --- | --- | --- |
| Webhook URL | Yes | HTTPS URL for **one** Smart Object |
| Signing Secret | Yes | Must start with `whsec_` |

Use a separate credential for each object. A secret for one object never authenticates another.

After saving credentials, run **Webhook → Ping** on a workflow to verify the URL and secret. Ping returns the object preset, declared capabilities, and available `colors` for Variant → Set.

## Operations

| Resource | Operation | Wire event | Notes |
| --- | --- | --- | --- |
| Webhook | Ping | `webhook.ping` | Health check; body is `{ "type": "webhook.ping" }` only |
| Info | Set | `info.set` | Optional `name` (≤120), `description` (≤2000) |
| Variant | Set | `variant.set` | Required `color` (from Ping → `colors`) |
| Switch | Set State | `switch.set_state` | Required boolean `on` |
| Switch | Toggle | `switch.toggle` | Flips current value |
| Counter | Set | `counter.set` | Required `count` ≥ 0 |
| Counter | Increment | `counter.increment` | Optional `by` (default 1) |
| Counter | Decrement | `counter.decrement` | Optional `by` (default 1); clamped at 0 |
| Counter | Reset | `counter.reset` | Clears to unset |
| Status | Set | `status.set` | `off` \| `on` \| `question` \| `alert` \| `working` |
| Status | Reset | `status.reset` | Back to `off` |
| Signal | Set | `signal.set` | `off` \| `on` \| `alert` |
| Signal | Reset | `signal.reset` | Back to `off` |
| Activity | Add | `activity.add` | `id`, `text`, optional `url` |
| Activity | Remove | `activity.remove` | By `id` |
| Activity | Clear | `activity.clear` | Empties the feed |

Presets only accept their declared capabilities (plus Ping). If you get `capability_not_declared`, run Ping and use an event the object supports.

## Signing and responses

Events are signed with Standard Webhooks v1 (`standardwebhooks`):

- JSON body is serialized **once**; that exact string is HMAC-signed and POSTed
- Signature material: `` `${webhook-id}.${webhook-timestamp}.${rawBody}` ``
- Headers: `webhook-id`, `webhook-timestamp`, `webhook-signature` (`v1,<base64>`)
- `Content-Type: application/json`

Success:

- Non-ping events: HTTP 200 with `status` of `dispatched` or `space_idle`
- Ping: HTTP 200 with `status` of `pong` (plus preset / capabilities / colors)

Useful errors are mapped into clear n8n messages (`not_found`, `token_revoked`, `capability_not_declared`, `429` rate limits, and related codes). The signing secret is never written to logs by this node.

## Rate limits

Gather typically enforces about **60 requests per minute per space**. Bursts can return HTTP 429. Back off using `RateLimit-Reset` / `Retry-After` when present, or space out workflow runs.

## Guest-visible feeds

**Activity** entries appear in the object details popover and can be **visible to guests**. Do not put secrets, private URLs with tokens, or sensitive incident details in activity text or URLs.

## Disclaimer

This is an **unofficial** community package maintained independently of Gather Presence, Inc. Gather product behavior, URLs, and error codes can change. Prefer Gather’s own docs and SDK when building first-party integrations.

## Example workflows

Importable stubs live in [`workflows/`](./workflows/) (ping-all, lamp demo, PR inbox, ops bot). See [`workflows/README.md`](./workflows/README.md). They ship inactive and without real webhook URLs or secrets.

## Development

```bash
npm install
npm run build
npm run lint
```

`npm run build` compiles TypeScript to `dist/` and copies SVG / `.node.json` assets.

Do not commit secrets. Publishing to npm under `@weeumson` requires an npm org you control and an auth token; this repo does not publish for you.

### Publish checklist (you own the org and token)

1. Create the npm organization `@weeumson` at https://www.npmjs.com/org/create (or claim it if you already control the name).
2. `npm login` with an account that can publish under that org.
3. From this package root: `npm run build && npm run lint`
4. Dry-run: `npm publish --access public --dry-run`
5. Publish: `npm publish --access public`
6. In n8n: Settings → Community Nodes → Install `@weeumson/n8n-nodes-gather`

## License

MIT

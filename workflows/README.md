# Gather n8n workflow stubs

Importable starter workflows for Weeumson Gather Smart Object drivers using community package `@weeumson/n8n-nodes-gather`.

## Prerequisites

1. Install the community package in n8n (`@weeumson/n8n-nodes-gather`).
2. Create three Gather credentials named:
   - **Gather Lamp**
   - **Gather Inbox**
   - **Gather Bot**
3. Point each credential at the matching Smart Object. Do not paste production webhook URLs into these JSON files.

## Node type remapping

These stubs use type string:

`@weeumson/n8n-nodes-gather.gatherSmartObject`

If import shows unknown nodes (older stub, or a differently named install), open each workflow and re-select the Gather Smart Object node once so n8n remaps the type and credential.

## Workflows

| File | Purpose |
| --- | --- |
| `gather-ping-all.json` | Manual ping of Lamp, Inbox, and Bot |
| `gather-lamp-demo.json` | Lamp Switch Set State, Toggle, and Variant Set examples |
| `gather-pr-inbox.json` | Every-15-minute stub: GitHub PR list → Inbox Activity + Counter |
| `gather-ops-bot.json` | Manual/schedule stub: Bot Status Set + Activity Add |

All workflows ship with `active: false`. Sticky notes explain intent and placeholders. `gather-pr-inbox.json` keeps GitHub steps as disabled placeholders so you can attach credentials locally.

## How to import in n8n

1. Open n8n.
2. **Workflows** → **Add workflow** menu (or overflow) → **Import from File** (wording varies by n8n version; some UIs use **Import from URL / File**).
3. Choose one of the JSON files in this folder.
4. Map or create the Gather credentials when prompted.
5. Re-select any unknown Gather nodes if the type string needs remapping (see above).
6. Review sticky notes, enable placeholder nodes only after credentials exist, then activate when ready.

You can also paste the JSON via **Import from URL / File** → paste clipboard in versions that support it.

## Safety

These files contain no secrets and no real Gather webhook URLs. Credential `id` fields are placeholders; n8n will rebind them to your instance credentials on import.

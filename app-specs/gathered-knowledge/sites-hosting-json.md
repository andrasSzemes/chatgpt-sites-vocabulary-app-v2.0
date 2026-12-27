# The `.openai/hosting.json` File and Its Variants

The `.openai/hosting.json` file is the deployment manifest for ChatGPT Sites. It does not contain application code. It connects the local project to the Site created in ChatGPT, specifies the deployment type, and declares any required storage or platform capabilities.

## Fundamental rules

- The file must be located at `.openai/hosting.json`.
- Sites supplies the `project_id` when the Site is created. Do not invent it, and preserve it when updating an existing Site.
- The presence of a `static` field means that the project uses static deployment.
- For a Worker deployment, omit `static` and make sure the build produces the Worker module at `dist/server/index.js`.
- Keep unused `d1` and `r2` bindings set to `null`.
- Edit the source manifest. A framework build may place a processed copy in the deployment artifact, for example at `dist/.openai/hosting.json`.

## Starter before registration

A newly initialized full-stack starter may not contain a `project_id` yet:

```json
{
  "d1": null,
  "r2": null
}
```

This is a development starting point and is not deployable by itself. After Sites registration, persist the returned `project_id` in the manifest.

## Static Site

When there is no server-side code, `static.directory` identifies the folder containing the finished HTML, CSS, JavaScript, and media files:

```json
{
  "project_id": "<sites-project-id>",
  "static": {
    "directory": "dist"
  }
}
```

The selected directory must contain `index.html` and every asset referenced by the page. Supported directory values are:

- `dist`
- `dist/client`
- `out`
- `build`
- `.output/public`

For example, a Next.js static export could use:

```json
{
  "project_id": "<sites-project-id>",
  "static": {
    "directory": "out"
  }
}
```

## Minimal Worker Site

When the Site has server-side behavior, omit `static`:

```json
{
  "project_id": "<sites-project-id>"
}
```

The build must then produce this required entry point:

```text
dist/server/index.js
```

The `index.js` file must be an ES module that default-exports an object with a `fetch` handler. Omitting `static` is not sufficient by itself: deployment is invalid without the Worker build output.

## Full-stack frontend and backend

A Vinext/React application with both a frontend and backend is also a Worker deployment, so it does not have a `static` field:

```json
{
  "project_id": "<sites-project-id>",
  "d1": null,
  "r2": null
}
```

A typical build is divided into client and server output:

```text
dist/
├── client/              # browser-side frontend and assets
└── server/
    └── index.js         # Cloudflare Worker
```

The Worker is the shared HTTP entry point. It can serve pages and assets, perform server-side rendering, and handle API endpoints.

## D1 database

D1 stores structured, durable data. The manifest contains a logical binding name; the starter convention is `DB`:

```json
{
  "project_id": "<sites-project-id>",
  "d1": "DB",
  "r2": null
}
```

Sites provisions or attaches the hosted resource during publication. The Worker accesses the binding through `env.DB`. Local and hosted databases are separate, and schema changes must be managed through migrations.

## R2 object storage

R2 stores uploaded or generated files, images, audio, and other objects. The starter convention is the binding name `BUCKET`:

```json
{
  "project_id": "<sites-project-id>",
  "d1": null,
  "r2": "BUCKET"
}
```

The Worker accesses R2 through the `env.BUCKET` binding.

## D1 and R2 together

```json
{
  "project_id": "<sites-project-id>",
  "d1": "DB",
  "r2": "BUCKET"
}
```

For a vocabulary application, words, user records, and learning progress could live in D1, while audio recordings and images could live in R2.

## Site-hosted MCP server

When a Site exposes its own MCP tools to ChatGPT or Codex, include `mcp` in the `capabilities` list:

```json
{
  "project_id": "<sites-project-id>",
  "d1": null,
  "r2": null,
  "capabilities": ["mcp"]
}
```

The Worker must also expose a stateless JSON-RPC `POST /mcp` endpoint. The manifest declaration does not implement the MCP protocol by itself.

## ChatGPT app and connector integrations

When the Site uses apps connected and authorized by each visitor, declare the eligible plugin and connector identifiers:

```json
{
  "project_id": "<sites-project-id>",
  "plugins": [
    {
      "id": "<plugin-id>",
      "connector_ids": ["<connector-id>"]
    }
  ],
  "connectors": [
    {
      "id": "<connector-id>",
      "action_selection_mode": "read_only"
    }
  ]
}
```

Supported `action_selection_mode` values are:

- `read_only`: requests read actions only. This is the default and safer choice.
- `all`: requests connector-wide read and write access. It is not a custom list of individual actions.

Use the identifiers returned by Sites eligibility discovery; never invent them. A static-only Site cannot invoke connectors because invocation must happen server-side in the request-scoped Worker environment of the current visitor.

## Combined full-stack example

A Worker-backed Site can use a database, object storage, an MCP capability, and a connector at the same time:

```json
{
  "project_id": "<sites-project-id>",
  "d1": "DB",
  "r2": "BUCKET",
  "capabilities": ["mcp"],
  "plugins": [
    {
      "id": "<plugin-id>",
      "connector_ids": ["<connector-id>"]
    }
  ],
  "connectors": [
    {
      "id": "<connector-id>",
      "action_selection_mode": "read_only"
    }
  ]
}
```

This is only a structural example. Declare only the capabilities and resources the application actually uses and for which Sites has granted eligibility.

## Quick decision table

| Application type | `static` field | Required build output |
| --- | --- | --- |
| Simple HTML/CSS/JS page | Present | `index.html` in the selected directory |
| Statically exported framework | Present | `dist/client`, `out`, `build`, or `.output/public` |
| API-only Worker | Absent | `dist/server/index.js` |
| Frontend and backend, SSR, or API | Absent | `dist/server/index.js` plus the framework's client output |
| Application using D1 or R2 | Absent | Worker build and the matching bindings |
| Application using connectors | Absent | Worker build plus eligible plugin and connector declarations |
| Site-hosted MCP server | Absent | Worker build, `capabilities: ["mcp"]`, and `POST /mcp` |

## Common mistakes

- Leaving the literal `<sites-project-id>` placeholder in the file.
- Copying the `project_id` from another Site.
- Using `static` when the application requires a server-side API.
- Omitting `static` without producing `dist/server/index.js`.
- Declaring a D1 or R2 binding under one name and using a different name in code.
- Inventing connector identifiers or actions instead of using Sites eligibility discovery.
- Failing to verify the built manifest after changing the source manifest.

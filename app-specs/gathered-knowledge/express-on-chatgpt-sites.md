# Express on ChatGPT Sites

Express 5.3.0 handled HTTP requests on a private ChatGPT Site backed by a Cloudflare Worker. We verified route parameters and JSON request bodies with a small app that echoed the submitted data. The test used no database.

## What the documentation covers

[Cloudflare’s Express guide](https://developers.cloudflare.com/workers/tutorials/deploy-an-express-app/) shows how to run Express in a Worker using Node.js compatibility and `httpServerHandler` from `cloudflare:node`. The [HTTP API reference](https://developers.cloudflare.com/workers/runtime-apis/nodejs/http/) explains how the Worker’s compatibility date affects which Node.js HTTP APIs are enabled by default.

We found no guidance in the [ChatGPT Sites documentation](https://help.openai.com/en/articles/20001339-creating-and-using-chatgpt-sites) on configuring `nodejs_compat` through the [Sites hosting manifest](sites-hosting-json.md) or checking which flags and compatibility date the hosted Worker uses.

## How we tested it

We ran the app locally with Wrangler, then used `wrangler deploy --dry-run --outdir dist/server --minify` to build the [Worker entry point](minimal-cloudflare-worker.md#minimal-build-output). We deployed the resulting bundle to a separate, owner-only ChatGPT Site.

The test project used these settings in `wrangler.jsonc`:

```json
{
  "compatibility_date": "2025-11-01",
  "compatibility_flags": ["nodejs_compat"]
}
```

The deployed `.openai/hosting.json` contained only `project_id`. Sites handled the deployment. The Wrangler settings above describe the local test and build.

The following excerpt shows how the Worker passed requests to Express:

```js
import express from "express";
import { httpServerHandler } from "cloudflare:node";

const app = express();
app.use(express.json({ limit: "4kb" }));

app.post("/api/topics/:id", (req, res) => {
  if (!req.is("application/json")) return res.sendStatus(415);
  if (typeof req.body?.title !== "string") return res.sendStatus(400);
  res.json({ id: req.params.id, title: req.body.title });
});

app.listen(3000);
export default httpServerHandler({ port: 3000 });
```

## Results

Opening the page while signed in triggered two requests. Express served the page, then the browser sent a JSON body to the test endpoint. Both requests produced the same results locally and on the deployed Site.

| Request | Observed response |
| --- | --- |
| `GET /` | `200 OK` with the HTML test page |
| `POST /api/topics/42` with `Content-Type: application/json` and `{"title":"Kávézás"}` | `200 OK` with `{"id":"42","title":"Kávézás"}` |

The response confirmed that Express read `42` from the URL and preserved the accented title from the JSON body. Locally, we also sent a `text/plain` request and verified that the route returned `415 Unsupported Media Type`.

The private Site returned `401 Unauthorized` for a signed-out request. After signing in, we verified both successful responses on the deployed test page.

The test confirms that we can use Express for routing and JSON parsing with this Sites deployment setup. The exact Node.js compatibility settings applied by Sites remain unknown.

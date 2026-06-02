# EyePop Instant Vision — demo

A tiny, working browser demo on top of the EyePop API: drag in a photo, get live person
detection with a bounding-box overlay, a count, and per-object confidence. Built as a
sales-ready artifact — the kind of thing you can pull up on a call — not a slide.

Built by **SideGuy Solutions** (Encinitas, CA) for Andy @ EyePop.ai.

## Run it (about 2 minutes)

```shell
export EYEPOP_API_KEY=<your key from the EyePop dashboard: Profile → API keys>
npm install
npm start
```

Then open **http://localhost:3000** and drag in any image with people in it
(a street scene, a crowd, a storefront, a venue).

Optional — to use a provisioned persistent worker session instead of a transient one:

```shell
export EYEPOP_SESSION_UUID=<your session uuid>
```

## How it's built

- **`server.mjs`** — a dependency-light Node server (Node's built-in `http`, no Express).
  It serves the UI and exposes one `POST /detect` endpoint that runs the uploaded image
  through the official [`@eyepop.ai/eyepop`](https://www.npmjs.com/package/@eyepop.ai/eyepop)
  SDK and returns the prediction JSON.
- **`public/index.html`** — a single self-contained page (inline CSS/JS, no build step):
  drag-drop, canvas overlay, live count + average confidence + round-trip time.

The API key **stays server-side** — per EyePop's own guidance, it never goes into the
browser bundle. The browser only ever sends image bytes and receives detection JSON.

## Swap the model

`server.mjs` defaults to `eyepop.person:latest` (person detection, no custom training).
Change that one line to any Pop you've trained — an object model, a custom category set —
and the same UI renders whatever comes back (the front end reads the result shape
defensively: `objects[]` with `classLabel` + bounding box). One demo, any Pop.

## Notes

- Verified against the EyePop Node SDK structure as published. Run it once with your own
  key to confirm the live round-trip in your environment before relying on it.
- Single image → one prediction. Point `source` at a video path in `server.mjs` and the
  SDK streams a prediction per frame (the endpoint already iterates all results).

— PJ · sideguysolutions.com · 858-461-8054

# Mentalista Logo

The visual identity of [Mentalista](https://mentalista.com/) uses brain waves to generate itself. The logo is a matrix of fixed points, each one an area of the brain, laid out after the [10-20 system](https://en.wikipedia.org/wiki/10%E2%80%9320_system_(EEG)) — the convention for placing EEG electrodes on the skull. Neural activity shows as connections between the points: a gradient line from one area of the brain to another.

Colours, scale, and the thickness of lines and dots are adjustable in the [editor](https://github.com/studio-mentalista/Mentalista-2D-logo-Editor/tree/master/editor), to generate the logo for whatever the graphic charter needs.

![The editor](https://raw.githubusercontent.com/studio-mentalista/Mentalista-2D-logo-Editor/master/assets/screenshot.png)

## Usage

Load it from the [Mentalista CDN](https://cdn.mentalista.com/logo/). No dependency, Canvas 2D only, about 12 KB.

```html
<canvas id="background"></canvas>
<script type="module">
  import { Background } from "https://cdn.mentalista.com/logo@3.0.0/dist/background.min.js";

  new Background({
    canvas: document.getElementById("background"),
    color: "#323232", alternateColor: "#121212", backgroundColor: "#000000",
  });
</script>
```

Or drop in a preset, which creates its own canvas:

```html
<script type="module" src="https://cdn.mentalista.com/logo@3.0.0/dark.js"></script>
<script type="module" src="https://cdn.mentalista.com/logo@3.0.0/light.js"></script>
```

For production, vendor it with the [`mental-cdn`](https://cdn.mentalista.com/) CLI rather than loading it on every page view:

```bash
mental-cdn install logo@3.0.0
```

```js
import { Background } from "./vendor/mental-cdn/logo/3.0.0/dist/background.min.js";
```

TypeScript declarations ship next to the bundle (`dist/background.min.d.ts`).

### Options

| Option | Default | |
|---|---|---|
| `canvas` | — | **Required.** Pinned over the whole viewport (`position: fixed`). |
| `string` | `".***.,*****,*****,.***."` | Shape: rows split by `,`, `*` a point, `.` an empty slot. |
| `coordinates` | random | Connections: `{ p1: "row,col", p2: "row,col", orientation: 0 \| 1 }`. |
| `color` | `"#FFFFFF"` | Points, and the end of each connection's gradient. |
| `alternateColor` | `"#CCCCCC"` | Start of each gradient, or the solid stroke when `isGradient` is off. |
| `backgroundColor` | `"#F2F2F2"` | |
| `pointWidth` / `strokeWidth` | `85` / `85` | |
| `scale` | `1` | Zoom around the logo's centre. |
| `smooth` | `0` | 0–100, flattens the curves. |
| `blendMode` | `"normal"` | One of `BLEND_MODES`. |
| `isTension` | `true` | Stretch the curves by the distance between their points. |
| `isRounded` | `false` | Round points and round line caps. |
| `isGridDisplayed` | `true` | Draw the points. |
| `isGradient` / `isAlpha` | `true` / `false` | Gradient lines; `isAlpha` fades them in from transparent. |
| `isDebug` | `false` | Show the curves' anchors and handles. |
| `animationSpeed` / `maxDashLength` | `2` / `2000` | The drawing animation: dash length gained per frame, and where it ends. |
| `dash` | `0` | Start above `maxDashLength` to skip the animation. |
| `nbBezierMax` | `30` | Upper bound for random connections. |
| `urlParam` | off | Query parameter to restore a shared logo from (see below). |

### Methods

| | |
|---|---|
| `update(settings)` | Change any option above and redraw. |
| `reset()` | Replay the drawing animation. |
| `setShape(string)` | New shape, with new random connections. |
| `randomize()` / `randomData()` | Random style and connections / random connections only. |
| `background(color)` | Change the background colour. |
| `toJSON()` / `load(data)` | Save and restore a logo (settings + connections). |
| `toURL()` | A link to the current page that restores this logo (needs `urlParam` on the page). |
| `toSVG()` / `toPNG()` | The finished logo as an SVG string / a PNG `Blob`. |
| `download("svg" \| "png" \| "json")` | Save it as `mentalista_D-M-YYYY.<ext>`. |
| `destroy()` | Stop the animation and detach from the canvas. |

### Share links and safety

`toURL()` encodes a logo into a link, and a page created with `urlParam: "rawData"` restores it on load. That is off by default: anyone can craft a link, so enable it only on pages meant to open shared logos, like the editor — not on a public site using the logo as a background.

Whatever comes through `load()` — a link or a JSON file — is treated as untrusted: values are type-checked and clamped, unknown keys and malformed connections are dropped, and nothing from it reaches an SVG export unescaped.

## Upgrading from 2.x

3.0 drops paper.js for plain Canvas 2D. The CDN paths and the `Background` export are unchanged, so most pages only change `@2.0.0` to `@3.0.0`. Check for:

- **`?rawData=`** is no longer read by default — pass `urlParam: "rawData"` where you relied on it.
- **Removed options** that had no effect: `strokeCap` (follows `isRounded`), `isLogotypeDisplayed`, `fontSize`, `gap`, `margin`.
- **Blend modes** paper.js emulated — `subtract`, `average`, `pin-light`, `negation`, `darker` — now fall back to `normal`.
- **`dist/libs/paper_0.12.17_esm.min.js`** is gone.

The full list is in the [changelog](https://github.com/studio-mentalista/Mentalista-2D-logo-Editor/blob/master/CHANGELOG.md).

## Development

```bash
npm install
npm run build        # dist/background.min.js + type declarations
npm run watch        # rebuild on change
npm run typecheck
npm run screenshot   # regenerate assets/screenshot.png (the image above)
```

[`editor/`](https://github.com/studio-mentalista/Mentalista-2D-logo-Editor/tree/master/editor) is the editor and [`example/`](https://github.com/studio-mentalista/Mentalista-2D-logo-Editor/tree/master/example) a minimal embed; both load the local `dist/`, so build first and serve the repo (MAMP, `npx serve`, …). `dist/` is not committed.

### Publishing to the CDN

1. Bump `version` in `package.json` and add a `## <version>` section to `CHANGELOG.md`.
2. Commit.
3. Publish with a publisher key:

   ```bash
   MENTALISTA_KEY=… npm run publish:cdn
   git tag v<version> && git push --tags
   ```

`publish:cdn` typechecks and builds, then refuses to go on if the version isn't higher than the CDN's latest, the working tree has uncommitted changes, or the changelog has no section for it. It publishes the `files` entries (`dist/`, `dark.js`, `light.js`, `LICENSE`) with a clean `package.json`, then sets the CDN readme (this file), the release note (the changelog section) and the licence.

## License

Copyright (c) Gille de Bast, Mentalista. All rights reserved. See [LICENSE](https://github.com/studio-mentalista/Mentalista-2D-logo-Editor/blob/master/LICENSE).

# Mentalista Logo Editor

The visual identity of [mentalista](https://mentalista.com/) uses brain waves to generate itself. The logo consists of a matrix of fixed points, each representing an area of the brain. This matrix is based on the [10-20 system](https://en.wikipedia.org/wiki/10%E2%80%9320_system_(EEG)), a convention for placing electrodes on the skull for measuring brain waves. On the logo, neural activity is reflected by the connection of the points between them. The path from one point to another is represented by a line of a degraded color connecting one area of the brain to another.

The color, scale and even the thickness of the lines and dots are adjustable in an [editor accessible online](https://api.mentalista.fr/logo/). It allows to generate the logo according to the needs of the graphic charter.

## Usage

Load it from the [Mentalista CDN](https://cdn.mentalista.com/logo/) — no dependency, Canvas 2D only:

```html
<canvas id="background"></canvas>
<script type="module">
  import { Background } from "https://cdn.mentalista.com/logo@3.0.0/dist/background.min.js";

  const bg = new Background({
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

For production, vendor it instead: `mental-cdn install logo@3.0.0`.

### Options

| Option | Default | |
|---|---|---|
| `canvas` | — | **Required.** Covers the viewport (`position: fixed`). |
| `string` | `".***.,*****,*****,.***."` | Shape: rows split by `,`, `*` a point, `.` an empty slot. |
| `coordinates` | random | Connections `{ p1: "row,col", p2: "row,col", orientation: 0 \| 1 }`. |
| `color` / `alternateColor` / `backgroundColor` | `#FFFFFF` / `#CCCCCC` / `#F2F2F2` | Points & gradient end / gradient start / background. |
| `pointWidth` / `strokeWidth` | `85` / `85` | |
| `scale` | `1` | Zoom around the logo's centre. |
| `smooth` | `0` | 0–100, flattens the curves. |
| `blendMode` | `"normal"` | One of `BLEND_MODES`. |
| `isTension`, `isRounded`, `isGridDisplayed`, `isAlpha`, `isGradient`, `isDebug` | `true`, `false`, `true`, `false`, `true`, `false` | |
| `animationSpeed` / `maxDashLength` / `dash` | `2` / `2000` / `0` | Drawing animation; start `dash` above `maxDashLength` to skip it. |
| `nbBezierMax` | `30` | Max random connections. |
| `urlParam` | `"rawData"` | Query parameter restoring a `toJSON()` payload; `false` to ignore the URL. |

### Methods

`update(settings)`, `reset()` (replay the animation), `setShape(string)`, `randomize()`, `randomData()`,
`background(color)`, `toJSON()` / `load(data)`, `toURL()`, `toSVG()`, `toPNG()`, `download("svg" | "png" | "json")`, `destroy()`.

## Development

```bash
npm install
npm run build        # dist/background.min.js + type declarations
npm run watch        # rebuild on change
npm run typecheck
```

The editor lives in [`editor/`](editor/index.html) (serve the repo, e.g. through MAMP, after a build);
[`example/`](example/index.html) is a minimal embed of the local build (the CDN snippet is under Usage).

### Publishing to the CDN

Bump `version` in `package.json`, then:

```bash
MENTALISTA_KEY=… npm run publish:cdn
```

It typechecks, builds, refuses a version not higher than the CDN's latest, stages the `files`
entries (`dist/`, `dark.js`, `light.js`) with a clean `package.json`, and runs `mental-cdn publish`.

## Gallery
![Interface](readme-assets/interface.png)

## 📄 License  
  
Copyright (c) 2022, Mentalista & Gille de Bast. All rights reserved.  
  
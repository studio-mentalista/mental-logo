# Changelog

## 3.0.0

A rewrite: TypeScript, plain Canvas 2D, no dependency. The CDN paths and the
`Background` export are unchanged, so most pages only need the version bumped.

### Breaking

- **paper.js is gone**, and with it `dist/libs/paper_0.12.17_esm.min.js`.
- **`?rawData=` is no longer read by default.** Pass `urlParam: "rawData"` to
  restore shared logos from the URL (the editor does). Anyone can craft a link,
  so leave it off on public pages.
- Removed options that had no effect: `strokeCap` (follows `isRounded`),
  `isLogotypeDisplayed`, `fontSize`, `gap`, `margin` (computed on resize).
- Blend modes paper.js emulated in software — `subtract`, `average`,
  `pin-light`, `negation`, `darker` — now fall back to `normal`. See
  `BLEND_MODES` for the supported list.
- The instance starts drawing immediately instead of waiting for `window` load.

### Added

- `toSVG()`, `toPNG()`, `download("svg" | "png" | "json")`.
- `toJSON()` / `load()` and `toURL()` for share links.
- `setShape(string)`, `destroy()`, exported `parseShape` and TypeScript types.
- HiDPI rendering; the canvas follows its own size (ResizeObserver).

### Fixed

- The grid now always covers the canvas. It used to leave bands top and bottom
  for any viewport between square and 4:3.
- `update()` ignored a setting whose current value was falsy (e.g. turning
  `isRounded` on).
- `isAlpha` crashed without `isGradient`.
- A malformed `?rawData=` threw; payloads from links and files are now
  validated, so they can no longer inject markup into an SVG export.
- The `canvas` type check never ran.

### Changed

- Rounded points are true circles; paper.js drew a slightly squarer shape.

## 2.0.0

The paper.js-based `Background` class, published to the CDN.

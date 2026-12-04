/**
 * Blend modes applied to the connections. These are the modes both Canvas 2D
 * (`globalCompositeOperation`) and SVG/CSS (`mix-blend-mode`) support natively.
 * `normal` and `add` are kept as aliases from the paper.js era.
 */
export const BLEND_MODES = [
    'normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten',
    'color-dodge', 'color-burn', 'hard-light', 'soft-light', 'difference', 'exclusion',
    'hue', 'saturation', 'color', 'luminosity', 'add',
] as const;

export type BlendMode = typeof BLEND_MODES[number];

/** Canvas composite operation for a blend mode; unknown modes fall back to normal. */
export function compositeOperation(mode: string): GlobalCompositeOperation {
    if (mode === 'add') return 'lighter';
    if (mode === 'normal' || !(BLEND_MODES as readonly string[]).includes(mode)) return 'source-over';
    return mode as GlobalCompositeOperation;
}

/** CSS `mix-blend-mode` for a blend mode (`add` has no CSS equivalent: `plus-lighter`). */
export function cssBlendMode(mode: string): string {
    if (mode === 'add') return 'plus-lighter';
    return (BLEND_MODES as readonly string[]).includes(mode) ? mode : 'normal';
}

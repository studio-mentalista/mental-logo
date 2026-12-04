import { cssBlendMode } from './blend.js';
import { cellPosition, connectionCurve, type Connection, type Layout, type Shape } from './geometry.js';

export interface SvgScene {
    width: number;
    height: number;
    layout: Layout;
    shape: Shape;
    coordinates: Connection[];
    scale: number;
    center: { x: number; y: number };
    pointWidth: number;
    strokeWidth: number;
    smooth: number;
    blendMode: string;
    color: string;
    alternateColor: string;
    backgroundColor: string | null;
    isTension: boolean;
    isRounded: boolean;
    isGridDisplayed: boolean;
    isAlpha: boolean;
    isGradient: boolean;
}

/** Rounded, and never anything but a finite number: values here may come from a shared link. */
const r = (n: unknown) => { const v = Number(n); return Number.isFinite(v) ? Math.round(v * 100) / 100 : 0; };

const escape = (value: string) =>
    value.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');

/** Render the logo as a standalone SVG document, fully drawn (no dash animation). */
export function renderSvg(scene: SvgScene): string {
    const { layout, center: c } = scene;
    const defs: string[] = [];
    // Per path, not per group: each curve blends with the ones drawn before it, as on canvas.
    const blend = cssBlendMode(scene.blendMode);
    const blendStyle = blend === 'normal' ? '' : ` style="mix-blend-mode:${blend}"`;
    const paths: string[] = [];

    scene.coordinates.forEach((connection, i) => {
        const { from, c1, c2, to } = connectionCurve(connection, layout, scene.isTension, scene.smooth);
        const degenerate = from.x === to.x && from.y === to.y;
        let stroke = escape(scene.alternateColor);

        if (scene.isGradient && !degenerate) {
            const id = `g${i}`;
            defs.push(
                `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${r(from.x)}" y1="${r(from.y)}" x2="${r(to.x)}" y2="${r(to.y)}">` +
                `<stop offset="0" stop-color="${escape(scene.alternateColor)}"${scene.isAlpha ? ' stop-opacity="0"' : ''}/>` +
                `<stop offset="1" stop-color="${escape(scene.color)}"/>` +
                `</linearGradient>`);
            stroke = `url(#${id})`;
        }

        paths.push(
            `<path d="M${r(from.x)} ${r(from.y)}C${r(c1.x)} ${r(c1.y)} ${r(c2.x)} ${r(c2.y)} ${r(to.x)} ${r(to.y)}"` +
            ` stroke="${stroke}"${blendStyle}/>`);
    });

    const points: string[] = [];
    if (scene.isGridDisplayed) {
        const half = scene.pointWidth / 2;
        for (const cell of scene.shape.flat()) {
            const { x, y } = cellPosition(cell, layout);
            points.push(scene.isRounded
                ? `<circle cx="${r(x)}" cy="${r(y)}" r="${r(half * Math.SQRT2)}"/>`
                : `<rect x="${r(x - half)}" y="${r(y - half)}" width="${r(scene.pointWidth)}" height="${r(scene.pointWidth)}"/>`);
        }
    }

    const transform = `translate(${r(c.x)} ${r(c.y)}) scale(${r(scene.scale)}) translate(${r(-c.x)} ${r(-c.y)})`;
    const cap = scene.isRounded ? 'round' : 'square';

    return [
        `<svg xmlns="http://www.w3.org/2000/svg" width="${r(scene.width)}" height="${r(scene.height)}" viewBox="0 0 ${r(scene.width)} ${r(scene.height)}">`,
        defs.length ? `<defs>${defs.join('')}</defs>` : '',
        scene.backgroundColor ? `<rect width="100%" height="100%" fill="${escape(scene.backgroundColor)}"/>` : '',
        `<g transform="${transform}">`,
        `<g fill="none" stroke-width="${r(scene.strokeWidth)}" stroke-linecap="${cap}">`,
        ...paths,
        `</g>`,
        points.length ? `<g fill="${escape(scene.color)}">${points.join('')}</g>` : '',
        `</g>`,
        `</svg>`,
    ].join('\n');
}

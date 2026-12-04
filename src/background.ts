/**
 * @name         Background
 * @description  Mentalista logo & background generator — a matrix of points based on the
 *               10-20 EEG system, connected by gradient bézier curves. Canvas 2D, no dependency.
 *
 * @created      2017-09-16
 * @author       Bastien DIDIER <bastien@mentalista.fr>
 * @copyright    (c) Gille de Bast, Mentalista. All rights reserved. See LICENSE.
 */

import { BLEND_MODES, compositeOperation, type BlendMode } from './blend.js';
import {
    cellPosition, connectionCurve, parseShape, shapeHeight, shapeWidth,
    type Cell, type Connection, type Layout, type Shape,
} from './geometry.js';
import { renderSvg } from './svg.js';

export { BLEND_MODES, type BlendMode };
export { parseShape, type Cell, type Connection, type Shape } from './geometry.js';

/** Everything that defines how the logo looks; serialised by `toJSON()`. */
export interface BackgroundSettings {
    /** Shape of the matrix: rows separated by `,`, `*` = point, `.` = empty slot. */
    string: string;
    /** Upper bound for the number of random connections. */
    nbBezierMax: number;
    /** Zoom applied around the centre of the logo. */
    scale: number;
    pointWidth: number;
    strokeWidth: number;
    /** 0–100: flattens the curves. */
    smooth: number;
    /** Dash length gained per frame while the drawing animates. */
    animationSpeed: number;
    /** Dash length at which the drawing animation ends. */
    maxDashLength: number;
    blendMode: BlendMode;
    /** Points, and the end colour of each connection's gradient. */
    color: string;
    /** Start colour of each connection's gradient (or the solid stroke without gradient). */
    alternateColor: string;
    backgroundColor: string;
    /** Stretch curve handles by the distance between the connected points. */
    isTension: boolean;
    /** Round points and round stroke caps. */
    isRounded: boolean;
    isGridDisplayed: boolean;
    /** Fade each gradient in from transparent (needs `isGradient`). */
    isAlpha: boolean;
    isGradient: boolean;
    /** Draw the anchor points and handles of every curve. */
    isDebug: boolean;
}

export interface BackgroundOptions extends Partial<BackgroundSettings> {
    canvas: HTMLCanvasElement;
    /** Connections to draw; random when omitted. */
    coordinates?: Connection[];
    /** Current dash length; start at `maxDashLength` to skip the drawing animation. Default 0. */
    dash?: number;
    /**
     * Restore a `toJSON()` payload from this query parameter (e.g. `"rawData"`, which `toURL()`
     * writes). Off by default: anyone can craft a link, so only enable it on pages meant to
     * open shared logos, like the editor. The payload is validated either way.
     */
    urlParam?: string | false;
}

/** The `toJSON()` / `?rawData=` payload. */
export interface BackgroundData {
    config: Partial<BackgroundSettings>;
    coordinates: Connection[];
}

export type ExportType = 'svg' | 'png' | 'json';

const DEFAULTS: BackgroundSettings = {
    string: '.***.,*****,*****,.***.',
    nbBezierMax: 30,
    scale: 1,
    pointWidth: 85,
    strokeWidth: 85,
    smooth: 0,
    animationSpeed: 2,
    maxDashLength: 2000,
    blendMode: 'normal',
    color: '#FFFFFF',
    alternateColor: '#CCCCCC',
    backgroundColor: '#F2F2F2',
    isTension: true,
    isRounded: false,
    isGridDisplayed: true,
    isAlpha: false,
    isGradient: true,
    isDebug: false,
};

const SETTING_KEYS = Object.keys(DEFAULTS) as (keyof BackgroundSettings)[];

export class Background implements BackgroundSettings {

    readonly canvas: HTMLCanvasElement;
    private readonly ctx: CanvasRenderingContext2D;

    string!: string;
    nbBezierMax!: number;
    scale!: number;
    pointWidth!: number;
    strokeWidth!: number;
    smooth!: number;
    animationSpeed!: number;
    maxDashLength!: number;
    blendMode!: BlendMode;
    color!: string;
    alternateColor!: string;
    backgroundColor!: string;
    isTension!: boolean;
    isRounded!: boolean;
    isGridDisplayed!: boolean;
    isAlpha!: boolean;
    isGradient!: boolean;
    isDebug!: boolean;

    shape: Shape;
    coordinates: Connection[];
    dash: number;
    /** Spacing between cells, recomputed on resize so the logo covers the canvas. */
    gap = { col: 88, row: 88 };
    /** Position of the top-left cell, recomputed on resize to centre the logo. */
    margin = { left: 0, top: 0 };

    private width_ = 0;
    private height_ = 0;
    private raf = 0;
    private destroyed = false;
    private readonly observer: ResizeObserver;

    constructor(options: BackgroundOptions) {
        if (!(options?.canvas instanceof HTMLCanvasElement))
            throw new Error("Background: `canvas` must be an HTMLCanvasElement");

        this.canvas = options.canvas;
        const ctx = this.canvas.getContext('2d');
        if (!ctx) throw new Error('Background: 2D canvas context unavailable');
        this.ctx = ctx;

        for (const key of SETTING_KEYS)
            (this as any)[key] = options[key] ?? DEFAULTS[key];

        this.dash = options.dash ?? 0;
        this.shape = parseShape(this.string);
        this.coordinates = options.coordinates ?? this.randomData();

        const fromUrl = options.urlParam ? readUrl(options.urlParam) : null;
        if (fromUrl) this.load(fromUrl, false);

        // The canvas covers the viewport; its pixel buffer follows its CSS size (see resize()).
        Object.assign(this.canvas.style, {
            position: 'fixed', left: '0', top: '0', margin: '0', padding: '0',
            width: '100%', height: '100%',
        });
        this.background(this.backgroundColor);

        // Fires once on observe, then on every size change of the canvas.
        this.observer = new ResizeObserver(() => this.resize());
        this.observer.observe(this.canvas);
    }

    // ========================================================
    // > LIFECYCLE
    // ========================================================

    /** Change settings and redraw. Unknown keys are ignored. */
    update(params: Partial<BackgroundSettings> & { dash?: number } = {}): void {
        for (const key of Object.keys(params) as (keyof typeof params)[]) {
            if (key === 'string') this.setShape(params.string!, false);
            else if (key === 'dash' || SETTING_KEYS.includes(key)) (this as any)[key] = params[key];
        }
        if ('backgroundColor' in params) this.background(this.backgroundColor);
        this.draw();
        this.play();
    }

    /** Re-measure the canvas, refit the grid to cover it, and redraw. */
    resize(): void {
        const rect = this.canvas.getBoundingClientRect();
        this.width_ = rect.width || window.innerWidth;
        this.height_ = rect.height || window.innerHeight;

        const dpr = window.devicePixelRatio || 1;
        this.canvas.width = Math.round(this.width_ * dpr);
        this.canvas.height = Math.round(this.height_ * dpr);

        this.gap = this.resizeGap();
        this.margin.left = this.innerLeft();
        this.margin.top = this.innerTop();
        this.update();
    }

    /** Replay the drawing animation from the start. */
    reset(): void {
        this.dash = 0;
        this.update();
    }

    /** Stop animating and detach from the canvas. */
    destroy(): void {
        this.destroyed = true;
        cancelAnimationFrame(this.raf);
        this.raf = 0;
        this.observer.disconnect();
    }

    // ========================================================
    // > LAYOUT
    // ========================================================

    /**
     * Spacing that makes the grid cover the canvas: the larger of "fit the width" and
     * "fit the height". Switches at the shape's own aspect ratio (4:3 for the default
     * shape), not when the canvas turns portrait.
     */
    resizeGap(): { col: number; row: number } {
        const gap = Math.max(this.width_ / this.width(), this.height_ / this.height());
        return { col: gap, row: gap };
    }

    innerLeft(): number {
        return (this.width_ - this.gap.col * this.width()) / 2;
    }

    innerTop(): number {
        return (this.height_ - this.gap.row * this.height()) / 2;
    }

    /** Highest column index of the shape. */
    width(): number {
        return shapeWidth(this.shape);
    }

    /** Highest row index of the shape. */
    height(): number {
        return shapeHeight(this.shape);
    }

    /** Replace the shape string; random connections are regenerated for the new grid. */
    setShape(string: string, redraw = true): void {
        this.shape = parseShape(string);
        this.string = string;
        this.coordinates = this.randomData();
        this.gap = this.resizeGap();
        this.margin.left = this.innerLeft();
        this.margin.top = this.innerTop();
        if (redraw) this.reset();
    }

    /** @deprecated Use `parseShape` (exported) — kept for 2.x callers. */
    string2shape(string: string): Shape {
        return parseShape(string);
    }

    // ========================================================
    // > RENDERING
    // ========================================================

    background(color: string): void {
        this.backgroundColor = color;
        this.canvas.style.backgroundColor = color;
    }

    private play(): void {
        if (this.raf || this.destroyed || this.dash > this.maxDashLength) return;
        this.raf = requestAnimationFrame(() => {
            this.raf = 0;
            this.dash += this.animationSpeed;
            this.update();
        });
    }

    private get layout(): Layout {
        return { left: this.margin.left, top: this.margin.top, col: this.gap.col, row: this.gap.row };
    }

    private get center(): { x: number; y: number } {
        return {
            x: this.margin.left + this.gap.col * this.width() / 2,
            y: this.margin.top + this.gap.row * this.height() / 2,
        };
    }

    private draw(): void {
        const { ctx } = this;
        const dpr = this.canvas.width / (this.width_ || 1);

        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        const c = this.center;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(c.x, c.y);
        ctx.scale(this.scale, this.scale);
        ctx.translate(-c.x, -c.y);

        const layout = this.layout;
        const dashed = this.dash < this.maxDashLength;
        const transparentStart = this.isAlpha ? this.transparent(this.alternateColor) : null;

        // (1) Connections
        for (const connection of this.coordinates) {
            const { from, c1, c2, to } = connectionCurve(connection, layout, this.isTension, this.smooth);

            ctx.save();
            ctx.globalCompositeOperation = compositeOperation(this.blendMode);
            ctx.lineWidth = this.strokeWidth;
            ctx.lineCap = this.isRounded ? 'round' : 'square';
            ctx.setLineDash(dashed ? [Math.max(0, this.dash), this.maxDashLength] : []);

            if (this.isGradient && (from.x !== to.x || from.y !== to.y)) {
                const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y);
                gradient.addColorStop(0, transparentStart ?? this.alternateColor);
                gradient.addColorStop(1, this.color);
                ctx.strokeStyle = gradient;
            } else {
                ctx.strokeStyle = this.alternateColor;
            }

            ctx.beginPath();
            ctx.moveTo(from.x, from.y);
            ctx.bezierCurveTo(c1.x, c1.y, c2.x, c2.y, to.x, to.y);
            ctx.stroke();
            ctx.restore();

            if (this.isDebug) this.drawHandles(from, c1, c2, to);
        }

        // (2) Grid
        if (this.isGridDisplayed) {
            ctx.fillStyle = this.color;
            const half = this.pointWidth / 2;
            for (const cell of this.shape.flat()) {
                const { x, y } = cellPosition(cell, layout);
                ctx.beginPath();
                // Rounded points pass through the square's corners (as paper.js's smoothing did).
                if (this.isRounded) ctx.arc(x, y, half * Math.SQRT2, 0, Math.PI * 2);
                else ctx.rect(x - half, y - half, this.pointWidth, this.pointWidth);
                ctx.fill();
            }
        }
    }

    private drawHandles(...[from, c1, c2, to]: { x: number; y: number }[]): void {
        const { ctx } = this;
        const size = 6 / this.scale;
        ctx.save();
        ctx.strokeStyle = ctx.fillStyle = '#009dec';
        ctx.lineWidth = 1 / this.scale;
        ctx.beginPath();
        ctx.moveTo(from.x, from.y); ctx.lineTo(c1.x, c1.y);
        ctx.moveTo(to.x, to.y); ctx.lineTo(c2.x, c2.y);
        ctx.stroke();
        for (const p of [from, to]) ctx.fillRect(p.x - size / 2, p.y - size / 2, size, size);
        for (const p of [c1, c2]) { ctx.beginPath(); ctx.arc(p.x, p.y, size / 2, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
    }

    /** The given CSS colour with alpha 0 (canvas gradients need an explicit rgba). */
    private transparent(color: string): string {
        const { ctx } = this;
        ctx.save();
        ctx.fillStyle = '#000';
        ctx.fillStyle = color;
        const normalised = String(ctx.fillStyle);
        ctx.restore();

        const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(normalised);
        if (hex) return `rgba(${parseInt(hex[1], 16)}, ${parseInt(hex[2], 16)}, ${parseInt(hex[3], 16)}, 0)`;
        return normalised.replace(/,\s*[\d.]+\)$/, ', 0)');
    }

    // ========================================================
    // > RANDOM
    // ========================================================

    randomData(): Connection[] {
        const count = Math.floor(Math.random() * this.nbBezierMax) + 1;
        return Array.from({ length: count }, () => ({
            p1: this.randomCoordinate(),
            p2: this.randomCoordinate(),
            orientation: Math.random() >= 0.5 ? 0 : 1,
        }));
    }

    /** A random cell: a random non-empty row first, then a random cell in it. */
    randomCoordinate(): Cell {
        const rows = this.shape.filter(row => row.length > 0);
        if (!rows.length) throw new Error('Background: the shape has no point');
        const row = rows[Math.floor(Math.random() * rows.length)];
        return row[Math.floor(Math.random() * row.length)];
    }

    randomize(): void {
        this.pointWidth = Math.floor(Math.random() * 100) + 1;
        this.isRounded = Math.random() >= 0.5;
        this.alternateColor = this.randomColor();
        this.color = this.randomColor();
        this.background(this.randomColor());
        this.strokeWidth = Math.floor(Math.random() * 100) + 1;
        this.coordinates = this.randomData();
        this.reset();
    }

    randomColor(): string {
        return '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
    }

    // ========================================================
    // > IMPORT / EXPORT
    // ========================================================

    /** Settings + connections; round-trips through `load()` and the `?rawData=` URL parameter. */
    toJSON(): BackgroundData {
        const config = Object.fromEntries(SETTING_KEYS.map(key => [key, this[key]])) as Partial<BackgroundSettings>;
        return { config, coordinates: this.coordinates.map(c => ({ ...c })) };
    }

    /**
     * Restore a `toJSON()` payload. Treated as untrusted (it may come from a link or a file):
     * every value is type-checked and clamped, and anything invalid is dropped.
     */
    load(data: BackgroundData, redraw = true): void {
        const { config, coordinates, shape } = sanitize(data);
        Object.assign(this, config);
        if (shape) {
            this.shape = shape;
            this.string = config.string!;
        }
        if (coordinates) this.coordinates = coordinates;
        if (redraw) {
            this.background(this.backgroundColor);
            this.resize();
            this.reset();
        }
    }

    /** A shareable link to the current page restoring this exact logo. */
    toURL(param = 'rawData'): string {
        const url = new URL(window.location.href);
        url.searchParams.set(param, JSON.stringify(this.toJSON()));
        return url.toString();
    }

    /** The logo, fully drawn, as an SVG document. */
    toSVG({ background = true } = {}): string {
        return renderSvg({
            width: this.width_,
            height: this.height_,
            layout: this.layout,
            shape: this.shape,
            coordinates: this.coordinates,
            scale: this.scale,
            center: this.center,
            pointWidth: this.pointWidth,
            strokeWidth: this.strokeWidth,
            smooth: this.smooth,
            blendMode: this.blendMode,
            color: this.color,
            alternateColor: this.alternateColor,
            backgroundColor: background ? this.backgroundColor : null,
            isTension: this.isTension,
            isRounded: this.isRounded,
            isGridDisplayed: this.isGridDisplayed,
            isAlpha: this.isAlpha,
            isGradient: this.isGradient,
        });
    }

    /** The logo, fully drawn, as a PNG at the canvas's device resolution. */
    async toPNG({ background = true } = {}): Promise<Blob> {
        const dash = this.dash;
        this.dash = Infinity;
        this.draw();

        const out = document.createElement('canvas');
        out.width = this.canvas.width;
        out.height = this.canvas.height;
        const ctx = out.getContext('2d')!;
        if (background) {
            ctx.fillStyle = this.backgroundColor;
            ctx.fillRect(0, 0, out.width, out.height);
        }
        ctx.drawImage(this.canvas, 0, 0);

        this.dash = dash;
        this.draw();

        return new Promise((resolve, reject) =>
            out.toBlob(blob => (blob ? resolve(blob) : reject(new Error('PNG export failed'))), 'image/png'));
    }

    /** Download the logo as `mentalista_D-M-YYYY.{svg,png,json}`. */
    async download(type: ExportType = 'svg'): Promise<void> {
        const blob =
            type === 'svg' ? new Blob([this.toSVG()], { type: 'image/svg+xml' }) :
            type === 'png' ? await this.toPNG() :
            new Blob([JSON.stringify(this.toJSON(), null, 2)], { type: 'application/json' });

        const d = new Date();
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `mentalista_${d.getDate()}-${d.getMonth() + 1}-${d.getFullYear()}.${type}`;
        document.body.appendChild(link);
        link.click();
        link.remove();
        // Revoking right after click() can cancel the download in some browsers.
        setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
    }
}

// ========================================================
// > VALIDATION OF UNTRUSTED PAYLOADS
// ========================================================

/** Accepted range per numeric setting; out-of-range values are clamped. */
const NUMBER_RANGES: { [K in keyof BackgroundSettings]?: [number, number] } = {
    nbBezierMax: [1, 1000],
    scale: [0.01, 100],
    pointWidth: [0, 2000],
    strokeWidth: [0, 2000],
    smooth: [0, 100],
    animationSpeed: [0.01, 10000],
    maxDashLength: [0, 1e6],
};

const COLOR_KEYS = ['color', 'alternateColor', 'backgroundColor'] as const;
const MAX_SHAPE_LENGTH = 1000;
const MAX_CONNECTIONS = 1000;
const CELL_PATTERN = /^\d{1,3},\d{1,3}$/;

const isColor = (value: unknown): value is string =>
    typeof value === 'string' && value.length <= 64 &&
    (typeof CSS === 'undefined' || CSS.supports('color', value));

function sanitize(data: unknown): {
    config: Partial<BackgroundSettings>;
    shape: Shape | null;
    coordinates: Connection[] | null;
} {
    const raw = (data && typeof data === 'object' ? data : {}) as Record<string, any>;
    const input = (raw.config && typeof raw.config === 'object' ? raw.config : {}) as Record<string, unknown>;
    const config: Record<string, unknown> = {};

    for (const key of SETTING_KEYS) {
        const value = input[key];
        if (value === undefined) continue;
        const expected = typeof DEFAULTS[key];

        if (key === 'string' || key === 'blendMode' || (COLOR_KEYS as readonly string[]).includes(key)) continue;
        if (expected === 'boolean' && typeof value === 'boolean') config[key] = value;
        if (expected === 'number' && typeof value === 'number' && Number.isFinite(value)) {
            const [lo, hi] = NUMBER_RANGES[key] ?? [-Infinity, Infinity];
            config[key] = Math.min(hi, Math.max(lo, value));
        }
    }

    for (const key of COLOR_KEYS)
        if (isColor(input[key])) config[key] = input[key];

    if (typeof input.blendMode === 'string' && (BLEND_MODES as readonly string[]).includes(input.blendMode))
        config.blendMode = input.blendMode;

    let shape: Shape | null = null;
    if (typeof input.string === 'string' && input.string.length <= MAX_SHAPE_LENGTH) {
        try {
            shape = parseShape(input.string);
            if (shape.flat().length) config.string = input.string;
            else shape = null;
        } catch { shape = null; }
    }

    let coordinates: Connection[] | null = null;
    if (Array.isArray(raw.coordinates)) {
        coordinates = raw.coordinates
            .slice(0, MAX_CONNECTIONS)
            .filter((c: any) => c && typeof c.p1 === 'string' && typeof c.p2 === 'string'
                && CELL_PATTERN.test(c.p1) && CELL_PATTERN.test(c.p2))
            .map((c: any): Connection => ({ p1: c.p1, p2: c.p2, orientation: Number(c.orientation) === 1 ? 1 : 0 }));
    }

    return { config: config as Partial<BackgroundSettings>, shape, coordinates };
}

function readUrl(param: string): BackgroundData | null {
    const raw = new URLSearchParams(window.location.search).get(param);
    if (!raw) return null;
    try {
        return JSON.parse(raw) as BackgroundData;
    } catch {
        console.warn(`Background: ignoring malformed ?${param}= parameter`);
        return null;
    }
}

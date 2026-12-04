/**
 * Pure geometry for the Mentalista logo: parsing the shape string and computing each
 * connection's cubic bézier. Shared by the canvas renderer and the SVG exporter so both
 * always draw exactly the same curves.
 */

/** A grid cell, written `"row,col"` (e.g. `"1,3"`). */
export type Cell = string;

/** A connection between two cells of the grid. */
export interface Connection {
    p1: Cell;
    p2: Cell;
    /** Which way the curve bends: 0 or 1. */
    orientation: 0 | 1;
}

/** The shape as rows of cells; an empty row is allowed. */
export type Shape = Cell[][];

export interface Point { x: number; y: number }

/** Where the grid sits on screen: its top-left corner and the spacing between cells. */
export interface Layout { left: number; top: number; col: number; row: number }

/** A cubic bézier in absolute coordinates. */
export interface Curve { from: Point; c1: Point; c2: Point; to: Point }

const SHAPE_PATTERN = /^[,*.]+$/;

/**
 * Parse a shape string: rows separated by `,`, a `*` is a point, a `.` an empty slot.
 * `".***.,*****,*****,.***."` is the default 10-20 matrix.
 */
export function parseShape(string: string): Shape {
    if (!SHAPE_PATTERN.test(string))
        throw new Error(`Shape string "${string}" is invalid: use only "*", "." and ","`);

    return string.split(',').map((line, row) =>
        [...line].flatMap((cell, col) => (cell === '*' ? [`${row},${col}`] : [])));
}

export function parseCell(cell: Cell): [row: number, col: number] {
    const [row, col] = cell.split(',').map(Number);
    return [row, col];
}

/** Highest column index used by the shape (at least 1, so layouts never divide by zero). */
export function shapeWidth(shape: Shape): number {
    const cols = shape.flat().map(cell => parseCell(cell)[1]);
    return Math.max(1, ...cols);
}

/** Highest row index of the shape (at least 1). */
export function shapeHeight(shape: Shape): number {
    return Math.max(1, shape.length - 1);
}

export function cellPosition(cell: Cell, layout: Layout): Point {
    const [row, col] = parseCell(cell);
    return { x: layout.left + layout.col * col, y: layout.top + layout.row * row };
}

/**
 * The bézier for one connection. Handles leave each end horizontally or vertically
 * (depending on the orientation) so the curve reads as a quarter-turn between cells.
 *
 * @param tension  Stretch the handles by the distance between the cells.
 * @param smooth   0–100: shortens the handles, flattening the curve.
 */
export function connectionCurve(
    { p1, p2, orientation }: Connection,
    layout: Layout,
    tension: boolean,
    smooth: number,
): Curve {
    const [row1, col1] = parseCell(p1);
    const [row2, col2] = parseCell(p2);

    const dx = col1 - col2;
    const dy = row1 - row2;
    const tx = tension ? Math.abs(dx) : 1;
    const ty = tension ? Math.abs(dy) : 1;
    const s = smooth / 100;

    const down  = { x: 0, y:  layout.row * ty - s * layout.row };
    const up    = { x: 0, y: -layout.row * ty + s * layout.row };
    const right = { x:  layout.col * tx - s * layout.col, y: 0 };
    const left  = { x: -layout.col * tx + s * layout.col, y: 0 };
    const none  = { x: 0, y: 0 };

    const first = Number(orientation) === 0;
    let handleIn = none;
    let handleOut = none;

    if (dx > 0 && dy > 0)      { handleIn = first ? down  : right; handleOut = first ? left  : up;    }
    else if (dx > 0 && dy < 0) { handleIn = first ? right : up;    handleOut = first ? down  : left;  }
    else if (dx < 0 && dy > 0) { handleIn = first ? down  : left;  handleOut = first ? right : up;    }
    else if (dx < 0 && dy < 0) { handleIn = first ? left  : up;    handleOut = first ? down  : right; }

    const from = cellPosition(p1, layout);
    const to = cellPosition(p2, layout);

    return {
        from,
        c1: { x: from.x + handleOut.x, y: from.y + handleOut.y },
        c2: { x: to.x + handleIn.x, y: to.y + handleIn.y },
        to,
    };
}

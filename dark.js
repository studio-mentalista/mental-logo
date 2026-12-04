/*! Mentalista Logo — dark background preset. Drop-in: <script type="module" src=".../logo@3/dark.js"></script> */
import { Background } from "./dist/background.min.js";

const canvas = document.createElement("canvas");
canvas.id = "background";
document.body.prepend(canvas);

new Background({ canvas, color: "#323232", alternateColor: "#121212", backgroundColor: "#000000" });

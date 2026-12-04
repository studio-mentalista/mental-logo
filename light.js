/*! Mentalista Logo — light background preset. Drop-in: <script type="module" src=".../logo@3/light.js"></script> */
import { Background } from "./dist/background.min.js";

const canvas = document.createElement("canvas");
canvas.id = "background";
document.body.prepend(canvas);

new Background({ canvas });

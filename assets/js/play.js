// Everything that needs the 3D engine. app.js loads this quietly after the page is on screen.
import { preloadTiles } from "./board3d.js";
import { Game } from "./game.js";
import { L1, L2, L3, L4 } from "./levels-a.js";
import { L5, L6, L7, L8, L9 } from "./levels-b.js";

const LEVELS = [L1, L2, L3, L4, L5, L6, L7, L8, L9];
export async function makeGame(opt) { await preloadTiles(); return new Game(LEVELS, opt); }

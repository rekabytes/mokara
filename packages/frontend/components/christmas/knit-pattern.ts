import { MARK_PATH } from "@/components/site/SiteMark";

/** `foot` runs a band along the bottom of a section. `rail` and `menu` place it
 * between the last link and the account in the sidebar. */
export type KnitBand = "foot" | "rail" | "menu";

const GROUND = "#463dd8";
const YARN = { ".": "#4f46e5", m: "#5c54ee", s: "#7a74f3", w: "#eceaff", r: "#f2496d" };
type Yarn = keyof typeof YARN;

const TREE = [
  "......w......",
  ".....www.....",
  "....wwwww....",
  ".....www.....",
  "....wwwww....",
  "...wwwwwww...",
  "....wwwww....",
  "...wwwwwww...",
  "..wwwwwwwww..",
  ".wwwwwwwwwww.",
  "......r......",
  "......r......",
  "....rrrrr....",
];
const FLAKE = [
  "......w......",
  "...w..w..w...",
  "....w.w.w....",
  "..w..www..w..",
  "...w..w..w...",
  ".w.w.w.w.w.w.",
  "wwwwwwrwwwwww",
  ".w.w.w.w.w.w.",
  "...w..w..w...",
  "..w..www..w..",
  "....w.w.w....",
  "...w..w..w...",
  "......w......",
];
/** Motifs are 13 stitches square, with three between them. */
const MOTIF = 13;
const STEP = 16;
const BAND_ROWS = 23;

function bandYarn(motifs: string[][], column: number, row: number): Yarn {
  const last = BAND_ROWS - 1;
  if (row === 0 || row === last) return column % 2 ? "r" : ".";
  if (row === 1 || row === last - 1) return "w";
  if (row === 3 || row === last - 3) return column % 4 === 0 ? "w" : ".";
  const x = (column % STEP) - 1;
  const stitch = motifs[Math.floor(column / STEP) % motifs.length][row - 5]?.[x];
  return stitch === "w" || stitch === "r" ? stitch : ".";
}

/** Top of the band inside the canvas, or null when it has no room. */
function bandTop(canvas: HTMLCanvasElement, band: KnitBand, rowHeight: number) {
  const height = BAND_ROWS * rowHeight;
  const box = canvas.getBoundingClientRect();
  if (band === "foot") return box.height - height - 14;
  const shell = canvas.closest(".app-shell");
  const links = shell?.querySelector(".app-nav")?.lastElementChild?.getBoundingClientRect();
  const account = shell?.querySelector(".rail-account")?.getBoundingClientRect();
  if (!links || !account || account.top - links.bottom <= height + 28) return null;
  return account.top - box.top - height - 14;
}

/** Knits the canvas, one V per stitch. The large Mokara mark is knitted where
 * the page already places it, so its size and position come from the page. */
export function drawKnit(canvas: HTMLCanvasElement, band: KnitBand) {
  const box = canvas.getBoundingClientRect();
  const pen = canvas.getContext("2d");
  const mark = canvas.parentElement
    ?.querySelector(":scope > svg, .app-rail-art > .app-mark, :scope > .app-mark")
    ?.getBoundingClientRect();
  if (!pen || !mark?.width || !box.width || !box.height) return;

  const shape = new Path2D(MARK_PATH);
  const inMark = (x: number, y: number) => pen.isPointInPath(shape, x, y);
  const link = Array.from({ length: MOTIF }, (_, row) =>
    Array.from({ length: MOTIF }, (_, column) =>
      inMark(24 + (column + 0.5) * 16, 24 + (row + 0.5) * 16) ? "r" : "."
    ).join("")
  );
  const motifs = [TREE, FLAKE, link];

  const width = band === "foot" ? 8 : band === "menu" ? 6 : 5;
  const height = width * 0.88;
  const top = bandTop(canvas, band, height);
  const firstRow = top === null ? null : Math.round(top / height);
  // The rail's canvas fills the window, but its band stays inside the sidebar.
  const bandEnd = band === "rail" ? 260 : Infinity;

  const yarns = new Map<Yarn, Path2D>();
  for (let row = 0; row * height < box.height; row++) {
    for (let column = 0; column * width < box.width; column++) {
      const x = column * width;
      const y = row * height;
      let yarn: Yarn = ".";
      if (firstRow !== null && row >= firstRow && row < firstRow + BAND_ROWS && x < bandEnd) {
        yarn = bandYarn(motifs, column, row - firstRow);
      } else if (row % 8 === 3 && (column + (row % 16 === 3 ? 0 : 6)) % 12 === 0) {
        yarn = "s";
      } else if (
        inMark(
          ((x + width / 2 + box.left - mark.left) / mark.width) * 256,
          ((y + height / 2 + box.top - mark.top) / mark.height) * 256
        )
      ) {
        yarn = "m";
      }
      const path = yarns.get(yarn) ?? new Path2D();
      yarns.set(yarn, path);
      path.moveTo(x + width * 0.17, y);
      path.lineTo(x + width * 0.45, y + height * 0.9);
      path.moveTo(x + width * 0.83, y);
      path.lineTo(x + width * 0.55, y + height * 0.9);
    }
  }

  const scale = Math.min(window.devicePixelRatio || 1, 2);
  // Setting the size also clears the canvas and its transform.
  canvas.width = Math.round(box.width * scale);
  canvas.height = Math.round(box.height * scale);
  pen.scale(scale, scale);
  pen.fillStyle = GROUND;
  pen.fillRect(0, 0, box.width, box.height);
  pen.lineWidth = width * 0.33;
  pen.lineCap = "round";
  for (const [yarn, path] of yarns) {
    pen.strokeStyle = YARN[yarn];
    pen.stroke(path);
  }
}

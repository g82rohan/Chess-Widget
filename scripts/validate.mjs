// Replays every main line with the widget's own chess engine and compares the
// last position with the one python-chess worked out (data/openings.json).
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const source = read("../widget/widget.js");
const expected = JSON.parse(read("../data/openings.json"));
const engine = source.slice(0, source.indexOf("// ---- colorways"));
const { OPEN, boardAt } = new Function(`${engine}; return { OPEN, boardAt };`)();

const toFen = board =>
  Array.from({ length: 8 }, (_, row) =>
    board
      .slice(row * 8, row * 8 + 8)
      .join("")
      .replace(/\.+/g, empty => empty.length),
  ).join("/");

let faults = OPEN.length === expected.length ? 0 : 1;
OPEN.forEach((opening, i) => {
  const { b } = boardAt(opening.moves, opening.moves.length);
  const turned = expected[i]?.side === "black";
  if (opening.turned !== turned || opening.name !== expected[i]?.name || toFen(b) !== expected[i]?.final_position) {
    faults++;
    console.error("Mismatch:", opening.name);
  }
});
console.log(`${OPEN.length} openings checked, ${faults} faults`);
process.exit(faults ? 1 : 0);

// The web page of Opening of the Day. It takes the openings, the chess engine, the colorways and the piece
// shapes from widget.js, the same file that the iPhone widget runs, and draws them with SVG and HTML.
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, attrs = {}) => {
    const e = document.createElementNS(NS, tag);
    for (const k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  };
  const el = (tag, props = {}, ...kids) => {
    const e = Object.assign(document.createElement(tag), props);
    e.append(...kids);
    return e;
  };
  const ZONE = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const LEAD_MS = 1000, // from the tap to the first move
    STEP_MS = 2000; // from one move to the next
  const SAVED = "opening-of-the-day.colorway",
    SHIFT = "opening-of-the-day.shift";
  const r3 = n => Math.round(n * 1000) / 1000;

  // ---- piece shapes: widget.js draws them in a 0...1 box, with ["A", cx, cy, r, 0, 360] for a circle
  const shapes = {};
  const shapeOf = type =>
    (shapes[type] ??= PIECES[type]
      .map(([c, ...n]) => {
        if (c === "Z") return "Z";
        if (c !== "A") return c + n.join(" ");
        const [x, y, r] = n;
        return `M${r3(x + r)} ${y}A${r} ${r} 0 1 1 ${r3(x - r)} ${y}A${r} ${r} 0 1 1 ${r3(x + r)} ${y}Z`;
      })
      .join(""));

  // ---- the board: 64 squares that stay, and one shape for each piece
  const squares = $("squares");
  const rects = Array.from({ length: 64 }, (_, i) =>
    squares.appendChild(
      svg("rect", { x: i & 7, y: i >> 3, width: 1, height: 1, class: ((i >> 3) + (i & 7)) % 2 ? "dark" : "light" }),
    ),
  );
  const men = squares.appendChild(svg("g"));
  let piece = new Array(64).fill(null), // the shape on each square of the engine's board
    drawn = new Array(64).fill("."),
    lit = [];

  // ---- state
  // The opening follows the day. `shift` holds how far this viewer has gone on or back, so that each new day shows
  // the one after the opening that they left off on. It is kept in this browser.
  let shift = 0,
    o, // the opening shown
    ply = 0,
    playing = false,
    timer = null;
  const dayNow = () => dayOf(Date.now(), ZONE);
  const openingOn = d => OPEN[((d % OPEN.length) + OPEN.length) % OPEN.length];
  const dateOf = (d, options) => new Intl.DateTimeFormat(undefined, { ...options, timeZone: "UTC" }).format(d * DAY);
  const at = i => (o.turned ? 63 - i : i); // a defense is seen from Black's side: the board turns by half
  const sideOf = x => (x.turned ? "Black" : "White");

  // Only the squares that a move changes are drawn again, and nothing slides or fades.
  function draw() {
    const { b, last } = boardAt(o.moves, ply),
      total = o.moves.length;
    for (let i = 0; i < 64; i++) {
      if (drawn[i] === b[i]) continue;
      piece[i]?.remove();
      piece[i] = null;
      if (b[i] === ".") continue;
      const white = b[i] === b[i].toUpperCase();
      piece[i] = men.appendChild(
        svg("path", {
          d: shapeOf(b[i].toLowerCase()),
          class: "man " + (white ? "w" : "b"),
          transform: `translate(${at(i) & 7} ${at(i) >> 3})`,
        }),
      );
    }
    drawn = b;
    for (const r of lit) r.removeAttribute("data-hl");
    lit = last ? [rects[at(last[0])], rects[at(last[1])]] : [];
    if (last) {
      lit[0].setAttribute("data-hl", "from");
      lit[1].setAttribute("data-hl", "to");
    }
    squares.setAttribute(
      "aria-label",
      `Chess board, ${o.name}, after ${ply} half-moves, ${sideOf(o)} at the bottom`,
    );

    $("sheet")
      .querySelectorAll(".mv")
      .forEach((cell, k) => {
        cell.disabled = k >= ply;
        cell.textContent = k < ply ? o.moves[k] : "\u00b7";
        if (k === ply - 1) cell.setAttribute("aria-current", "true");
        else cell.removeAttribute("aria-current");
      });
    $("count").textContent = ply ? `Move ${Math.ceil(ply / 2)} of ${Math.ceil(total / 2)}` : "Start position";
    $("bar-fill").style.width = (100 * ply) / total + "%";
    $("bar").setAttribute("aria-valuemax", total);
    $("bar").setAttribute("aria-valuenow", ply);
    $("back").disabled = ply === 0;
    $("forward").disabled = ply === total;

    // Play, then Playing while the line runs (it takes no tap), then Replay at the last move
    const mode = ply >= total ? "replay" : playing ? "playing" : "play";
    $("play-word").textContent = { play: "Play", playing: "Playing", replay: "Replay" }[mode];
    $("play-icon").setAttribute(
      "d",
      {
        play: "M6 3.5v13l10-6.5z",
        playing: "M4 10h.01M10 10h.01M16 10h.01",
        replay: "M4 4v4.5h4.5M4.6 8.5A6.5 6.5 0 1 1 3.5 10",
      }[mode],
    );
    $("play").setAttribute("aria-disabled", mode === "playing");
    $("play").setAttribute("aria-label", { play: "Play the main line", playing: "Playing the main line", replay: "Replay the main line" }[mode]);
  }

  function stop() {
    clearTimeout(timer);
    timer = null;
    playing = false;
  }
  function tick() {
    ply++;
    if (ply >= o.moves.length) stop();
    else timer = setTimeout(tick, STEP_MS);
    draw();
  }
  function play() {
    if (playing) return;
    stop();
    ply = 0;
    playing = true;
    timer = setTimeout(tick, LEAD_MS);
    draw();
  }
  // an arrow or a move on the scoresheet also stops a line that is playing
  function go(n) {
    stop();
    ply = Math.max(0, Math.min(o.moves.length, n));
    draw();
  }

  // ---- an opening: everything that does not change while its line plays
  function show() {
    stop();
    const today = dayNow(),
      d = today + shift;
    o = openingOn(d);
    ply = 0;
    const total = o.moves.length;
    $("when").textContent = "Today \u00b7 " + dateOf(today, { weekday: "long", month: "long", day: "numeric" });
    $("name").textContent = o.name;
    $("official").textContent = o.variation;
    $("facts").replaceChildren(
      el("li", { className: "eco", textContent: o.eco }),
      el("li", { textContent: Math.ceil(total / 2) + " moves" }),
      el("li", { textContent: `Seen from ${sideOf(o)}'s side` }),
    );
    $("ranks").replaceChildren(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => el("span", { textContent: o.turned ? k + 1 : 8 - k })));
    $("files").replaceChildren(...[0, 1, 2, 3, 4, 5, 6, 7].map(k => el("span", { textContent: FILES[o.turned ? 7 - k : k] })));
    $("sheet").replaceChildren(
      ...Array.from({ length: Math.ceil(total / 2) }, (_, row) =>
        el(
          "li",
          {},
          el("span", { className: "no", textContent: row + 1 + "." }),
          ...[2 * row, 2 * row + 1]
            .filter(k => k < total)
            .map(k => {
              const cell = el("button", { className: "mv", type: "button" });
              cell.setAttribute("aria-label", `Go to move ${row + 1}, ${k % 2 ? "Black" : "White"}: ${o.moves[k]}`);
              cell.addEventListener("click", () => go(k + 1));
              return cell;
            }),
        ),
      ),
    );
    $("next").replaceChildren(
      ...[1, 2, 3].map(k => {
        const x = openingOn(d + k),
          label = k === 1 ? "Tomorrow" : dateOf(today + k, { weekday: "long" });
        const row = el(
          "button",
          { type: "button" },
          el("span", { className: "day", textContent: label }),
          el("span", { className: "what", textContent: x.name }),
          el("span", { className: "side", textContent: sideOf(x) }),
        );
        row.addEventListener("click", () => turn(k));
        return el("li", {}, row);
      }),
    );
    // the pieces of the day before may stand elsewhere, or the board may have turned
    for (const p of piece) p?.remove();
    piece = new Array(64).fill(null);
    drawn = new Array(64).fill(".");
    draw();
  }

  // to the opening `d` places on in the list, or back
  function turn(d) {
    const n = OPEN.length;
    shift = (((shift + d) % n) + n) % n;
    try {
      localStorage.setItem(SHIFT, shift);
    } catch {}
    show();
  }

  // ---- colorways: the page takes all its colors from the one that is picked
  const KEYS = ["ground", "ink", "soft", "pale", "deep", "from", "to", "button", "label"];
  const isDark = hex => {
    const [r, g, b] = [1, 3, 5].map(k => parseInt(hex.slice(k, k + 2), 16));
    return 0.299 * r + 0.587 * g + 0.114 * b < 128;
  };
  function paint(name, keep) {
    // with no pick of the viewer's own, the page has the color of the widget
    const way =
        COLORWAYS.find(c => c.name === name) ?? COLORWAYS.find(c => c.name === COLORWAY) ?? COLORWAYS[0],
      root = document.documentElement;
    for (const k of KEYS) root.style.setProperty("--" + k, way[k]);
    root.style.colorScheme = isDark(way.ground) ? "dark" : "light";
    for (const b of $("ways").children) b.setAttribute("aria-pressed", b.dataset.name === way.name);
    if (keep)
      try {
        localStorage.setItem(SAVED, way.name);
      } catch {}
  }
  $("ways").replaceChildren(
    ...COLORWAYS.map(way => {
      const dot = el("i");
      dot.style.background = `linear-gradient(135deg, ${way.ground} 50%, ${way.deep} 50%)`;
      const b = el("button", { type: "button", className: "way" }, dot, way.name);
      b.dataset.name = way.name;
      b.addEventListener("click", () => paint(way.name, true));
      return b;
    }),
  );
  let saved = null;
  try {
    saved = localStorage.getItem(SAVED);
  } catch {}
  paint(saved);

  // ---- controls
  $("play").addEventListener("click", play);
  $("back").addEventListener("click", () => go(ply - 1));
  $("forward").addEventListener("click", () => go(ply + 1));
  $("prev-opening").addEventListener("click", () => turn(-1));
  $("next-opening").addEventListener("click", () => turn(1));
  document.addEventListener("keydown", e => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowLeft") go(ply - 1);
    else if (e.key === "ArrowRight") go(ply + 1);
    else if (e.key === " " && !e.target.closest("button, a")) play();
    else return;
    e.preventDefault();
  });

  try {
    const n = parseInt(localStorage.getItem(SHIFT), 10);
    if (n > 0 && n < OPEN.length) shift = n;
  } catch {}
  show();
  // at midnight the page moves on to the next opening
  let last = dayNow();
  setInterval(() => {
    const now = dayNow();
    if (now !== last) show();
    last = now;
  }, 30000);
})();

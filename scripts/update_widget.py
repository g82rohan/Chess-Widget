"""Step 4: write data/openings.json into the OPEN list of widget/widget.js."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FIELDS = ("name", "short", "shown_plies", "eco", "variation", "side", "moves")


def main():
    path = ROOT / "widget" / "widget.js"
    openings = json.loads((ROOT / "data" / "openings.json").read_text(encoding="utf-8"))
    rows = "".join(
        "  " + json.dumps([o[f] for f in FIELDS], ensure_ascii=False) + ",\n" for o in openings
    )
    source = path.read_text(encoding="utf-8")
    source, found = re.subn(
        r"(const OPEN = \[\n).*?(\n?\]\.map\()",
        lambda m: m[1] + rows + m[2].lstrip("\n"),
        source,
        flags=re.S,
    )
    if found != 1:
        raise SystemExit("The OPEN list was not found in widget.js")
    path.write_text(source, encoding="utf-8")
    print(f"Wrote {len(openings)} openings to {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()

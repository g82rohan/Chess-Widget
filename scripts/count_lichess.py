"""Step 1: count opening lines in one file of the public Lichess game archive.

Downloads about 1 GB on the first run. Bullet games are left out.
Output: data/raw/lichess_counts.pkl -> (number of games, {move prefix: count})
"""
import collections
import pickle
import re
import urllib.request
from pathlib import Path

import pyarrow.parquet as pq

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
SOURCE = (
    "https://huggingface.co/datasets/Lichess/standard-chess-games/resolve/main/"
    "data/year=2025/month=09/train-00030-of-00062.parquet"
)
MAX_PLIES = 22
MIN_COUNT = 8  # rarer prefixes are dropped from the result
CLEAN = re.compile(r"\{[^}]*\}|\d+\.+|[?!]+")  # comments, move numbers, annotations


def main():
    RAW.mkdir(parents=True, exist_ok=True)
    archive = RAW / "lichess.parquet"
    if not archive.exists():
        print("Downloading", SOURCE)
        urllib.request.urlretrieve(SOURCE, archive)

    counts, games, days = collections.Counter(), 0, set()
    columns = ["Event", "movetext", "UTCDate"]
    for batch in pq.ParquetFile(archive).iter_batches(20_000, columns=columns):
        events, texts, dates = (batch.column(i).to_pylist() for i in range(3))
        days.update(map(str, set(dates)))
        for event, text in zip(events, texts):
            if "ullet" in event:  # Bullet and UltraBullet
                continue
            tokens = CLEAN.sub("", text[:1500]).split()[:MAX_PLIES]
            moves = [t for t in tokens if t[0] not in "01*"]
            if len(moves) < 4:
                continue
            games += 1
            for n in range(1, len(moves) + 1):
                counts[" ".join(moves[:n])] += 1
        if len(counts) > 9_000_000:  # keep memory in check
            counts = collections.Counter({k: v for k, v in counts.items() if v > 1})

    kept = {k: v for k, v in counts.items() if v >= MIN_COUNT}
    with open(RAW / "lichess_counts.pkl", "wb") as f:
        pickle.dump((games, kept), f)
    print(f"{games:,} games from {', '.join(sorted(days))}; {len(kept):,} lines kept")


if __name__ == "__main__":
    main()

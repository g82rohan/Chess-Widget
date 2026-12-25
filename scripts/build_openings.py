"""Step 3: measure how often each named opening is played, and build the main lines.

Positions are compared, not move orders, so transpositions count.
Reads:  data/selection.csv, data/master_moves.json and the counts in data/raw
Writes: data/openings.json, data/openings.csv, data/all_named_openings.csv
"""
import collections
import csv
import json
import pickle
import random
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

import chess

DATA = Path(__file__).resolve().parent.parent / "data"
RAW = DATA / "raw"
ECO_URL = "https://raw.githubusercontent.com/lichess-org/chess-openings/master/"
MASTERS_URL = "https://explorer.lichess.ovh/masters?"
HEADERS = {"User-Agent": "chess-widget-stats/1.0 (github.com/g82rohan/chess-widget)"}

MIN_SHARE = 0.05  # percent of games, averaged over the two sites
MIN_PLIES = 14  # shortest main line, where the data allows it
EXTRA_PLIES = 6  # moves shown after the named position, at least
MIN_MASTER_GAMES = 20  # with fewer, use what everyday players choose
MIN_CROWD_GAMES = 30

# Moves added by hand, so that a line stays inside the opening it is named after
FORCED = {
    "Caro-Kann Defense: Exchange Variation": "cxd5 Bd3",
    "Slav Defense: Modern Line": "Nf6 Nc3 dxc4",
    "Old Indian Defense": "Nf6 Nc3 Nbd7 e4 e5",
}
# The name list reaches this position by 3. Nd2; 3. Nc3 is far more common
USE_COMMON_ORDER = {"Caro-Kann Defense: Classical Variation"}


def plain(san):
    return re.sub("[+#]", "", san)


def family(name):
    return name.split(":")[0]


def load_names():
    """The official names: [(ECO code, name, moves, position)]."""
    names = []
    (RAW / "eco").mkdir(parents=True, exist_ok=True)
    for volume in "abcde":
        path = RAW / "eco" / f"{volume}.tsv"
        if not path.exists():
            urllib.request.urlretrieve(f"{ECO_URL}{volume}.tsv", path)
        for row in path.read_text(encoding="utf-8").splitlines()[1:]:
            eco, name, pgn = row.split("\t")[:3]
            moves = re.sub(r"\d+\.+", "", pgn).split()
            names.append((eco, name, moves, play(moves).epd()))
    return names


def play(moves):
    board = chess.Board()
    for san in moves:
        board.push_san(san)
    return board


def load_counts():
    with open(RAW / "lichess_counts.pkl", "rb") as f:
        lichess_games, lichess = pickle.load(f)
    chesscom, chesscom_games = collections.Counter(), 0
    for row in open(RAW / "chesscom_games.txt"):
        moves = row.split()[:22]
        chesscom_games += 1
        for n in range(1, len(moves) + 1):
            chesscom[" ".join(moves[:n])] += 1
    chesscom = {k: v for k, v in chesscom.items() if v >= 2 or k in lichess}
    return (lichess_games, chesscom_games), (lichess, chesscom)


def count_positions(totals, tables):
    """Turn counts of move orders into counts of positions."""
    positions = collections.defaultdict(lambda: [0, 0])
    orders = collections.defaultdict(collections.Counter)
    boards = {"": chess.Board()}
    for site, table in enumerate(tables):
        for line in sorted(table, key=lambda k: k.count(" ")):
            before, _, san = line.rpartition(" ")
            if line not in boards:
                if before not in boards:
                    continue
                board = boards[before].copy(stack=False)
                try:
                    board.push_san(san)
                except ValueError:
                    continue
                boards[line] = board
            position = boards[line].epd()
            positions[position][site] += table[line]
            orders[position][line] += table[line] / totals[site]
    return positions, orders


class Masters:
    """Most common replies in master games, from the Lichess explorer (cached)."""

    def __init__(self):
        self.path = DATA / "master_moves.json"
        self.cache = json.loads(self.path.read_text()) if self.path.exists() else {}

    def replies(self, board):
        key = ",".join(move.uci() for move in board.move_stack)
        if key not in self.cache:
            query = urllib.parse.urlencode({"play": key, "topGames": 0})
            request = urllib.request.Request(MASTERS_URL + query, headers=HEADERS)
            reply = json.load(urllib.request.urlopen(request, timeout=30))
            self.cache[key] = [[m["san"], m["white"] + m["draws"] + m["black"]] for m in reply["moves"]]
            time.sleep(0.35)
        return sorted(self.cache[key], key=lambda m: -m[1])

    def save(self):
        rows = [f"{json.dumps(k)}: {json.dumps(v)}" for k, v in sorted(self.cache.items())]
        self.path.write_text("{\n" + ",\n".join(rows) + "\n}\n")


def crowd_reply(board, positions, totals):
    """The most common reply of everyday players, or None if there are too few games."""
    best = (0, None)
    for move in list(board.legal_moves):
        san = board.san(move)
        board.push(move)
        a, b = positions.get(board.epd(), (0, 0))
        board.pop()
        score = a / totals[0] + b / totals[1] if a + b >= MIN_CROWD_GAMES else 0
        if score > best[0]:
            best = (score, san)
    return best[1]


def spread(openings):
    """Order the cycle so that two openings of one family never follow each other."""
    random.seed(3)
    openings = openings[:]
    random.shuffle(openings)
    groups = collections.defaultdict(list)
    for opening in openings:
        groups[family(opening["official"])].append(opening)
    slots = sorted(
        ((i + random.random() * 0.6 + 0.2) / len(group), key, i)
        for key, group in groups.items()
        for i in range(len(group))
    )
    order = [groups[key][i] for _, key, i in slots]
    kind = lambda i: family(order[i % len(order)]["official"])
    for _ in range(9):
        for i in range(1, len(order)):
            if kind(i) != kind(i - 1):
                continue
            for j in range(2, len(order) - 1):
                fits_here = kind(j) not in (kind(i - 1), kind(i + 1))
                fits_there = kind(i) not in (kind(j - 1), kind(j + 1))
                if abs(i - j) > 2 and fits_here and fits_there:
                    order[i], order[j] = order[j], order[i]
                    break
    return order


def main():
    names = load_names()
    totals, tables = load_counts()
    positions, orders = count_positions(totals, tables)
    masters = Masters()
    first_name = {}
    for eco, name, _, position in names:
        first_name.setdefault(position, (eco, name))

    def share(position):
        counts = positions.get(position, (0, 0))
        return [100 * count / total for count, total in zip(counts, totals)]

    openings = []
    for row in csv.DictReader(open(DATA / "selection.csv", encoding="utf-8")):
        official = row["official_name"]
        position = max((n[3] for n in names if n[1] == official), key=lambda p: sum(share(p)))
        lichess, chesscom = share(position)
        if (lichess + chesscom) / 2 < MIN_SHARE:
            continue
        line = min((n[2] for n in names if n[1] == official and n[3] == position), key=len)[:]
        if official in USE_COMMON_ORDER:
            line = orders[position].most_common(1)[0][0].split()
        shown = len(line)
        line += FORCED.get(official, "").split()
        board, crowd_moves = play(line), 0
        while len(line) < max(MIN_PLIES, shown + EXTRA_PLIES):
            replies = masters.replies(board)
            if replies and replies[0][1] >= MIN_MASTER_GAMES:
                san = replies[0][0]
            else:
                san = crowd_reply(board, positions, totals)
                if san is None:
                    break
                crowd_moves += 1
            line.append(san)
            board.push_san(san)

        # the most specific official name of this family that the line passes through
        board, eco, variation = chess.Board(), None, None
        for san in line:
            board.push_san(san)
            found = first_name.get(board.epd())
            if found and family(found[1]) == family(official):
                eco, variation = found
        openings.append({
            "name": row["title"],
            "short": row["short_title"],
            "official": official,
            "eco": eco,
            "variation": variation,
            "side": row["side"],
            "shown_plies": shown,
            "moves": " ".join(map(plain, line)),
            "final_position": board.board_fen(),
            "lichess_percent": round(lichess, 3),
            "chesscom_percent": round(chesscom, 3),
            "moves_from_everyday_games": crowd_moves,
        })
    masters.save()

    openings = spread(openings)
    rows = ",\n".join("  " + json.dumps(o, ensure_ascii=False) for o in openings)
    (DATA / "openings.json").write_text(f"[\n{rows}\n]\n", encoding="utf-8")
    ranked = sorted(openings, key=lambda o: -o["lichess_percent"] - o["chesscom_percent"])
    write_csv(DATA / "openings.csv", ranked)

    every = []
    for eco, name, moves, position in names:
        a, b = positions.get(position, (0, 0))
        if a + b:
            lichess, chesscom = share(position)
            every.append({
                "eco": eco, "name": name, "moves": " ".join(map(plain, moves)),
                "lichess_games": a, "chesscom_games": b,
                "lichess_percent": round(lichess, 4), "chesscom_percent": round(chesscom, 4),
            })
    every.sort(key=lambda o: -o["lichess_percent"] - o["chesscom_percent"])
    write_csv(DATA / "all_named_openings.csv", every)
    print(f"{len(openings)} openings from {totals[0]:,} Lichess and {totals[1]:,} Chess.com games")


def write_csv(path, rows):
    with open(path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, rows[0].keys(), lineterminator="\n")
        writer.writeheader()
        writer.writerows(rows)


if __name__ == "__main__":
    main()

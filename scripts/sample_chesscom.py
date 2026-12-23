"""Step 2: sample rated games through the public Chess.com API.

Takes random players from many countries, one request at a time, and up to 60 of
each player's games from one month. Only the opening moves are saved: no names,
ratings, results or links.
Output: data/raw/chesscom_games.txt, one game per line
"""
import json
import random
import re
import time
import urllib.error
import urllib.request
from pathlib import Path

RAW = Path(__file__).resolve().parent.parent / "data" / "raw"
API = "https://api.chess.com/pub/"
HEADERS = {"User-Agent": "chess-widget-stats/1.0 (github.com/g82rohan/chess-widget)"}
MONTH = "2026/11"
COUNTRIES = (
    "US IN GB DE FR BR ES PL PH CA AU IT NL TR MX AR ID ZA SE NO CO EG VN PT CZ RO "
    "GR DK FI IE CL PE NG KE BD PK MY SG NZ HU AT BE CH HR RS"
).split()
GAMES_PER_PLAYER = 60
MAX_PLIES = 24
TIME_LIMIT = 1500  # seconds
MAX_GAMES = 120_000


def get(path):
    for _ in range(3):
        try:
            request = urllib.request.Request(API + path, headers=HEADERS)
            return json.load(urllib.request.urlopen(request, timeout=40))
        except urllib.error.HTTPError as error:
            if error.code != 429:
                return None
            time.sleep(20)  # asked to slow down
        except Exception:
            time.sleep(2)
    return None


def wanted(game):
    return (
        game.get("rules") == "chess"
        and game.get("rated")
        and game.get("time_class") in ("blitz", "rapid", "daily")
        and game.get("pgn")
        and "SetUp" not in game["pgn"]
    )


def opening_moves(pgn):
    text = re.sub(r"\{[^}]*\}|\d+\.+", "", pgn.split("\n\n", 1)[1])
    return [t for t in text.split()[:MAX_PLIES] if t not in ("1-0", "0-1", "1/2-1/2", "*")]


def main():
    random.seed(7)
    RAW.mkdir(parents=True, exist_ok=True)
    pool = {}
    for country in COUNTRIES:
        reply = get(f"country/{country}/players")
        if reply and reply.get("players"):
            pool[country] = random.sample(reply["players"], len(reply["players"]))

    seen, players, games, turn, start = set(), 0, 0, 0, time.time()
    with open(RAW / "chesscom_games.txt", "w") as out:
        while time.time() - start < TIME_LIMIT and games < MAX_GAMES:
            active = [names[turn] for names in pool.values() if turn < len(names)]
            if not active:
                break
            for name in active:  # one player from each country in turn
                reply = get(f"player/{name}/games/{MONTH}")
                found = [g for g in (reply or {}).get("games", []) if wanted(g) and g["url"] not in seen]
                if not found:
                    continue
                players += 1
                for game in random.sample(found, min(GAMES_PER_PLAYER, len(found))):
                    seen.add(game["url"])
                    moves = opening_moves(game["pgn"])
                    if len(moves) >= 4:
                        out.write(" ".join(moves) + "\n")
                        games += 1
            turn += 1
    print(f"{games:,} games from {players:,} players in {len(pool)} countries")


if __name__ == "__main__":
    main()

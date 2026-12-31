# Opening of the Day

An iPhone and iPad widget for the Claude app that shows a different chess opening every day. Tap **Play** and it runs through the main line, move by move.

<p align="center"><img src="docs/large.png" width="340" alt="The large widget: a chess board partway through the French Defense, Exchange Variation, seen from Black's side, its moves, a progress bar and buttons"></p>

## What it does

- **109 openings, defenses and variations**, chosen by how often people really play them on Lichess and Chess.com.
- **A new one each day**, changing at midnight. The full cycle takes 109 days, and neighboring days never show the same family of openings.
- **Starts from the first position each day.** Tap Play and the whole main line runs, one move every 2 seconds. The button reads Playing until the last move, then Replay. Arrows beside it step back and forward one move at a time, on every size but Small.
- **Next and previous opening.** Two buttons move on to the next opening or back to the one before, without waiting for tomorrow. Each new day then shows the one after the opening you left off on. They are on every size but Small.
- **Seen from the right side.** Defenses put Black at the bottom of the board, and openings that White steers put White there: 66 and 43 of them.
- **Official names and ECO codes**, from the Lichess opening list.
- **Every move stays on screen.** Long lines wrap onto the next line.
- **Five colorways**, set by one line at the top of the code.
- Home Screen sizes from Small to Extra Large, plus the Lock Screen.

## Colorways

The Claude app has no settings screen for a widget, so the color is one line at the top of `widget/widget.js`: `const COLORWAY = "Porcelain";`. Change the name to any of the five below.

![The medium widget in ice blue, royal navy, burgundy, porcelain, and black and white](docs/colorways.png)

## Web version

The same openings, board and controls also run as a web page, in `web/`. It shows the opening of the day, plays its main line, steps through it with the arrows or the scoresheet, moves to the next or previous opening, and switches between the five colorways. It loads `widget.js` unchanged, so the page and the widget always share one opening list and one chess engine. It also opens in the widget's colorway, the `COLORWAY` line of that file, until a visitor picks another.

To open it on your own computer, copy `widget/widget.js` next to `web/index.html` and serve the folder, for example with `python -m http.server`.

## How the openings were chosen

| Source | Games counted | Period | Notes |
| --- | ---: | --- | --- |
| [Lichess open archive](https://huggingface.co/datasets/Lichess/standard-chess-games) | 865,182 | 15–16 September 2025 | Rated games, one file of the archive, bullet left out |
| Chess.com public API | 75,697 | November 2026 | Rated blitz, rapid and daily games of 2,237 random players from 43 countries |

1. Every position in the first 22 plies was counted, so different move orders that reach the same position count together.
2. Positions were matched to the official names in [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings).
3. From the most played names, well-known openings were picked by hand. Generic names and near duplicates were left out.
4. An opening stays if it averages at least **0.05%** of games across the two sites.
5. After the named position, the line follows the most common reply in the Lichess masters database. Where fewer than 20 master games exist, it follows everyday players instead.
6. The side at the bottom was set by hand, in the `side` column of `data/selection.csv`. A defense keeps Black there in all its variations, even those that White picks, such as the Alapin Sicilian.
7. Three lines have a few moves set by hand so that they stay inside their opening: the Caro-Kann Exchange, the Slav and the Old Indian.

**Limits.** The Chess.com figures come from a sample, not its full database. Its player list for the United States was unavailable, so American players are under-represented. The Lichess games cover two days only.

## What is in here

```text
widget/
  widget.js                The widget: opening list, small chess engine, drawing
  widget.json              Its name and description
data/
  openings.json            The 109 openings, in the order the widget shows them
  openings.csv             The same list, most played first
  all_named_openings.csv   Play counts for all 2,030 named lines that were seen
  selection.csv            The hand-picked candidates, their short titles and sides
  master_moves.json        Saved replies from the Lichess masters database
web/
  index.html, app.js       The web page, which loads widget.js as it is
scripts/                   Steps that rebuild the data and the widget's list
```

No player names, ratings or individual games are stored in this repository, only totals.

### Columns

| Column | Meaning |
| --- | --- |
| `eco`, `variation` | Code and official name of the most specific named position on the line |
| `official` | Official name of the opening |
| `side` | Whose side of the board is at the bottom, `white` or `black` |
| `shown_plies` | Half-moves that reach the named position |
| `lichess_percent`, `chesscom_percent` | Share of counted games that reached that position |
| `moves_from_everyday_games` | How many moves of the line come from everyday rather than master games |

## Rebuild it

Needs Python 3.10 or later and Node 18 or later.

```bash
pip install -r requirements.txt

python scripts/count_lichess.py     # downloads about 1 GB
python scripts/sample_chesscom.py   # takes about 25 minutes
python scripts/build_openings.py    # measures openings and builds the lines
python scripts/update_widget.py     # writes the list into widget.js

node scripts/validate.mjs           # replays every line and checks the last position
```

The Chess.com sample is drawn afresh each time, so its percentages will shift a little. `validate.mjs` works on its own, without any downloads.

## Use the widget

The files run inside the Claude app, not as a standalone iOS app. They need iOS 26.4 or later and a recent version of Claude. To make your own copy, give `widget.js` and `widget.json` to Claude in the app and ask it to create a widget from them.

## License

The code is released under the [MIT License](LICENSE). The opening names come from Lichess's list, which is in the public domain (CC0).

## Credits

Opening names and game data come from Lichess, which shares them openly, and play counts from Chess.com's public API. This is a personal project and is not affiliated with or endorsed by Lichess, Chess.com or Anthropic.

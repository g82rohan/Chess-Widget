// Opening of the Day: a widget for the Claude app on iPhone and iPad.
// It shows a different chess opening each day and plays its main line on a tap.

// The look of the widget: one of the names in COLORWAYS below. The Claude app has no settings for a widget, so the
// color is set here.
const COLORWAY = "Porcelain";

const DAY = 86400000,
  LEAD = 700, // the first move comes on the first whole second after this, so about 1 s after the tap
  STEP = 2000, // from one move to the next: whole seconds, since iOS rounds other gaps unevenly
  FILES = "abcdefgh";
const FORMATS = new Map(),
  formatOf = (locale, options) => {
    const key = locale + JSON.stringify(options);
    if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options));
    return FORMATS.get(key);
  };
const dayOf = (when, zone) => {
  const p = {};
  for (const { type, value } of formatOf("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(when)))
    p[type] = +value;
  return Date.UTC(p.year, p.month - 1, p.day) / DAY;
};
const midnights = (now, n = 3) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(now);
    return { at: new Date(d.getFullYear(), d.getMonth(), d.getDate() + i + 1).getTime() + 1000, state: {} };
  });

// [name, short name, plies that reach the named position, ECO code, official variation name, main line]
// Written by scripts/update_widget.py from data/openings.json.
// prettier-ignore
const OPEN = [
  ["Sicilian: Hyper Dragon", "Hyper Dragon", 4, "B36", "Sicilian Defense: Accelerated Dragon, Maróczy Bind", "black", "e4 c5 Nf3 g6 d4 cxd4 Nxd4 Nc6 c4 Nf6 Nc3 d6 Be2 Nxd4"],
  ["Giuoco Piano", "Giuoco Piano", 6, "C54", "Italian Game: Classical Variation, Giuoco Pianissimo", "white", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d3 d6 O-O O-O Re1 a5"],
  ["Caro-Kann: Exchange", "Caro Exchange", 5, "B13", "Caro-Kann Defense: Exchange Variation, Rubinstein Variation", "black", "e4 c6 d4 d5 exd5 cxd5 Bd3 Nc6 c3 Nf6 Bf4 Bg4 Qb3 Qd7"],
  ["Levitsky Attack", "Levitsky", 3, "D00", "Queen's Pawn Game: Levitsky Attack", "white", "d4 d5 Bg5 h6 Bh4 c6 e3 Qb6 Qc1 e5 Nf3 e4 Nfd2 Ne7"],
  ["English: Agincourt", "Agincourt", 2, "A14", "English Opening: Agincourt Defense, Neo-Catalan Declined", "white", "c4 e6 Nf3 d5 g3 Nf6 Bg2 Be7 O-O O-O b3 c5 Bb2 Nc6"],
  ["French: Advance", "French Advance", 5, "C02", "French Defense: Advance Variation, Euwe Variation", "black", "e4 e6 d4 d5 e5 c5 c3 Nc6 Nf3 Bd7 Be2 Nge7 Na3 cxd4"],
  ["Four Knights: Scotch", "4 Knights Scotch", 7, "C47", "Four Knights Game: Scotch Variation Accepted", "white", "e4 e5 Nf3 Nc6 Nc3 Nf6 d4 exd4 Nxd4 Bb4 Nxc6 bxc6 Bd3 d5"],
  ["Petrov's Defense", "Petrov", 4, "C42", "Petrov's Defense: Classical Attack, Mason-Showalter Variation", "black", "e4 e5 Nf3 Nf6 Nxe5 d6 Nf3 Nxe4 d4 d5 Bd3 Nc6 O-O Be7"],
  ["QGD: Marshall", "QGD Marshall", 4, "D06", "Queen's Gambit Declined: Marshall Defense", "black", "d4 d5 c4 Nf6 cxd5 Nxd5 e4 Nf6 Nc3 e5"],
  ["Sicilian: Closed", "Closed Sicilian", 4, "B26", "Sicilian Defense: Closed", "black", "e4 c5 Nc3 Nc6 g3 g6 Bg2 Bg7 d3 d6 Be3 Rb8 Qd2 b5"],
  ["Ruy Lopez: Bird", "Ruy Bird", 6, "C61", "Ruy Lopez: Bird Variation", "white", "e4 e5 Nf3 Nc6 Bb5 Nd4 Nxd4 exd4 O-O Bc5 d3 c6 Ba4 Ne7"],
  ["Vienna: Max Lange", "Max Lange", 4, "C28", "Vienna Game: Stanley Variation, Three Knights Variation", "white", "e4 e5 Nc3 Nc6 Bc4 Nf6 d3 Na5 Nge2 Nxc4 dxc4 Bc5 O-O d6"],
  ["Pirc: Classical", "Pirc Classical", 8, "B08", "Pirc Defense: Classical Variation, Quiet System, Czech Defense", "black", "e4 d6 d4 Nf6 Nc3 g6 Nf3 Bg7 Be2 O-O O-O c6 a4 Nbd7"],
  ["Scandinavian: Modern", "Scandi Modern", 4, "B01", "Scandinavian Defense: Richter Variation", "black", "e4 d5 exd5 Nf6 d4 Nxd5 Nf3 g6 c4 Nb6 Nc3 Bg7 c5 Nd5"],
  ["French: Winawer", "Winawer", 6, "C18", "French Defense: Winawer Variation, Warsaw Variation", "black", "e4 e6 d4 d5 Nc3 Bb4 e5 c5 a3 Bxc3 bxc3 Ne7 Qg4 O-O"],
  ["Scotch Gambit", "Scotch Gambit", 7, "C44", "Scotch Game: Scotch Gambit, Advance Variation", "white", "e4 e5 Nf3 Nc6 d4 exd4 Bc4 Nf6 e5 d5 Bb5 Ne4 Nxd4 Bd7"],
  ["Italian: Center Attack", "Center Attack", 9, "C54", "Italian Game: Classical Variation, Greco Gambit, Modern Line", "white", "e4 e5 Nf3 Nc6 Bc4 Bc5 c3 Nf6 d4 exd4 e5 d5 Bb5 Ne4 cxd4"],
  ["Sicilian: Dragon", "Dragon", 10, "B76", "Sicilian Defense: Dragon Variation, Yugoslav Attack", "black", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 g6 Be3 Bg7 f3 O-O Qd2 Nc6"],
  ["Caro-Kann: Panov", "Panov Attack", 7, "B14", "Caro-Kann Defense: Panov Attack, Main Line", "black", "e4 c6 d4 d5 exd5 cxd5 c4 Nf6 Nc3 e6 Nf3 Bb4 cxd5 Nxd5"],
  ["Elephant Gambit", "Elephant", 4, "C40", "Elephant Gambit: Paulsen Countergambit", "black", "e4 e5 Nf3 d5 exd5 e4 Qe2 Nf6 d3 Qxd5"],
  ["Veresov Attack", "Veresov", 5, "D01", "Richter-Veresov Attack: Two Knights System", "white", "d4 Nf6 Nc3 d5 Bg5 Nbd7 Nf3 h6 Bh4 e6 e3 Be7 Bd3"],
  ["Ruy Lopez: Berlin", "Berlin", 6, "C67", "Ruy Lopez: Berlin Defense, l'Hermet Variation", "black", "e4 e5 Nf3 Nc6 Bb5 Nf6 O-O Nxe4 d4 Nd6 Bxc6 dxc6 dxe5 Nf5"],
  ["Falkbeer Countergambit", "Falkbeer", 4, "C31", "King's Gambit Declined: Falkbeer Countergambit, Modern Transfer", "black", "e4 e5 f4 d5 exd5 exf4 Nf3 Nf6 Bc4 Nxd5 O-O Be6 Bb3 Be7"],
  ["Latvian Gambit", "Latvian", 4, "C40", "Latvian Gambit", "black", "e4 e5 Nf3 f5 Nxe5 Qf6 d4 d6 Nc4 fxe4 Nc3 Qg6 Ne3 Nf6"],
  ["QGD: Three Knights", "QGD 3 Knights", 7, "D58", "Queen's Gambit Declined: Tartakower Defense", "black", "d4 Nf6 c4 e6 Nf3 d5 Nc3 Be7 Bg5 h6 Bh4 O-O e3 b6"],
  ["Sicilian: McDonnell", "McDonnell", 3, "B21", "Sicilian Defense: McDonnell Attack, Tal Gambit", "black", "e4 c5 f4 d5 exd5 Nf6 Bb5 Bd7 Bxd7 Qxd7 c4 e6 Qe2 Bd6"],
  ["Scandinavian: Gubinsky", "Gubinsky-Melts", 6, "B01", "Scandinavian Defense: Bronstein Variation", "black", "e4 d5 exd5 Qxd5 Nc3 Qd6 d4 Nf6 Nf3 a6 g3 Bg4 Bg2 Nc6"],
  ["Bishop's Opening", "Bishop's", 3, "C24", "Bishop's Opening: Paulsen Defense", "white", "e4 e5 Bc4 Nf6 d3 c6 Nf3 d5 Bb3 Bd6 Nc3 dxe4 Ng5 O-O"],
  ["Torre Attack", "Torre", 5, "D03", "Queen's Pawn Game: Torre Attack, Gossip Variation", "white", "d4 d5 Nf3 Nf6 Bg5 Ne4 Bf4 c5 e3 Qb6 Qc1 Nc6 c3 Bf5"],
  ["Slav Defense", "Slav", 5, "D17", "Slav Defense: Czech Variation, Krause Attack", "black", "d4 d5 c4 c6 Nf3 Nf6 Nc3 dxc4 a4 Bf5 Ne5 Nbd7 Nxc4 Qc7"],
  ["Englund Gambit", "Englund", 2, "A40", "Englund Gambit: Main Line", "black", "d4 e5 dxe5 Nc6 Nf3 Qe7 Bf4 Qb4 Bd2 Qxb2 Nc3 Bb4 Rb1 Qa3"],
  ["Sicilian: Alapin", "Alapin", 3, "B22", "Sicilian Defense: Alapin Variation, Smith-Morra Declined", "black", "e4 c5 c3 Nf6 e5 Nd5 d4 cxd4 Nf3 Nc6 cxd4 d6 Bc4 Nb6"],
  ["Nimzowitsch: Kennedy", "Kennedy", 4, "B00", "Nimzowitsch Defense: Kennedy Variation, Paulsen Attack", "black", "e4 Nc6 d4 e5 dxe5 Nxe5 Nf3 Nxf3 Qxf3 Qf6 Qg3"],
  ["Danish Gambit", "Danish Gambit", 5, "C21", "Danish Gambit", "white", "e4 e5 d4 exd4 c3 d5 exd5 Qxd5 cxd4 Nc6 Nf3 Bg4 Be2 Bb4"],
  ["Polish Opening", "Polish", 1, "A00", "Polish Opening", "white", "b4 e5 Bb2 Bxb4 Bxe5 Nf6 Nf3 O-O e3 d5 c4 c5 a3 Ba5"],
  ["King's Indian Defense", "King's Indian", 8, "E97", "King's Indian Defense: Orthodox Variation, Aronin-Taimanov Defense", "black", "d4 Nf6 c4 g6 Nc3 Bg7 e4 d6 Nf3 O-O Be2 e5 O-O Nc6"],
  ["Réti Opening", "Réti", 3, "A11", "Réti Opening: Anglo-Slav Variation, Gurevich System", "white", "Nf3 d5 c4 c6 e3 Nf6 Nc3 e6 b3 Bd6 Bb2 O-O Be2 Nbd7"],
  ["Evans Gambit", "Evans Gambit", 7, "C52", "Italian Game: Evans Gambit, Tartakower Attack", "white", "e4 e5 Nf3 Nc6 Bc4 Bc5 b4 Bxb4 c3 Ba5 d4 d6 Qb3 Qd7"],
  ["French: King's Indian", "French KIA", 3, "C00", "French Defense: King's Indian Attack", "black", "e4 e6 d3 d5 Nd2 Nf6 Ngf3 b6 c3 Be7 Qa4 c6 e5 Nfd7"],
  ["Alekhine Defense", "Alekhine", 4, "B05", "Alekhine Defense: Modern Variation, Main Line", "black", "e4 Nf6 e5 Nd5 d4 d6 Nf3 Bg4 Be2 e6 O-O Be7 c4 Nb6"],
  ["Ruy Lopez: Exchange", "Ruy Exchange", 7, "C69", "Ruy Lopez: Exchange Variation, Gligoric Variation", "white", "e4 e5 Nf3 Nc6 Bb5 a6 Bxc6 dxc6 O-O f6 d4 exd4 Nxd4 c5"],
  ["Bird Opening", "Bird", 2, "A03", "Bird Opening: Dutch Variation", "white", "f4 d5 Nf3 g6 g3 Bg7 Bg2 Nf6 O-O O-O d3 c5 c3 Nc6"],
  ["Nimzo-Indian Defense", "Nimzo-Indian", 6, "E56", "Nimzo-Indian Defense: Normal Variation, Gligoric System, Bernstein Defense", "black", "d4 Nf6 c4 e6 Nc3 Bb4 e3 O-O Bd3 d5 Nf3 c5 O-O Nc6"],
  ["Old Indian Defense", "Old Indian", 3, "A55", "Old Indian Defense: Normal Variation", "black", "d4 d6 c4 Nf6 Nc3 Nbd7 e4 e5 Nf3 Be7 Be2 O-O O-O c6"],
  ["Ponziani Opening", "Ponziani", 5, "C44", "Ponziani Opening: Jaenisch Counterattack", "white", "e4 e5 Nf3 Nc6 c3 Nf6 d4 Nxe4 d5 Ne7 Nxe5 Ng6 Nxg6 hxg6"],
  ["Caro-Kann: Advance", "Caro Advance", 5, "B12", "Caro-Kann Defense: Advance Variation, Short Variation", "black", "e4 c6 d4 d5 e5 Bf5 Nf3 e6 Be2 Nd7 O-O Ne7 Nbd2 h6"],
  ["King's Indian Attack", "KIA", 3, "A07", "King's Indian Attack: Yugoslav Variation", "white", "Nf3 d5 g3 Nf6 Bg2 c6 O-O Bg4 d3 Nbd7 Nbd2 e5 e4 dxe4"],
  ["Vienna: Falkbeer", "Vienna", 4, "C26", "Vienna Game: Mieses Variation", "white", "e4 e5 Nc3 Nf6 g3 d5 exd5 Nxd5 Bg2 Nxc3 bxc3 Bd6 Nf3 O-O"],
  ["Sicilian: Najdorf", "Najdorf", 10, "B90", "Sicilian Defense: Najdorf Variation, English Attack", "black", "e4 c5 Nf3 d6 d4 cxd4 Nxd4 Nf6 Nc3 a6 Be3 e5 Nb3 Be6 f3 h5"],
  ["Philidor Defense", "Philidor", 4, "C41", "Philidor Defense: Exchange Variation", "black", "e4 e5 Nf3 d6 d4 exd4 Nxd4 Nf6 Nc3 Be7 Be2 O-O O-O Re8"],
  ["Center Game Accepted", "Center Game", 4, "C21", "Center Game Accepted", "white", "e4 e5 d4 exd4 Qxd4 Nc6 Qe3 Nf6 Nc3 Bb4 Bd2 O-O O-O-O Re8"],
  ["Grünfeld Defense", "Grünfeld", 6, "D86", "Grünfeld Defense: Exchange Variation, Classical Variation", "black", "d4 Nf6 c4 g6 Nc3 d5 cxd5 Nxd5 e4 Nxc3 bxc3 Bg7 Bc4 c5"],
  ["Queen's Gambit Declined", "QGD", 6, "D35", "Queen's Gambit Declined: Exchange Variation, Positional Variation", "black", "d4 d5 c4 e6 Nc3 Nf6 cxd5 exd5 Bg5 c6 e3 Be7 Bd3 Nbd7"],
  ["Old Benoni", "Old Benoni", 2, "A44", "Benoni Defense: Semi-Benoni", "black", "d4 c5 d5 e5 e4 d6 Nc3 Be7 Nf3 Bg4 h3 Bxf3 Qxf3 Bg5"],
  ["King's Gambit Accepted", "King's Gambit", 5, "C39", "King's Gambit Accepted: Kieseritzky Gambit, Anderssen Defense", "white", "e4 e5 f4 exf4 Nf3 g5 h4 g4 Ne5 Nf6 Bc4 d5 exd5 Bd6"],
  ["London System", "London", 5, "D02", "Queen's Pawn Game: London System", "white", "d4 d5 Nf3 Nf6 Bf4 c5 e3 Nc6 Nbd2 Qb6 dxc5 Qxb2 Rb1 Qc3"],
  ["English: Symmetrical", "Symmetrical", 2, "A30", "English Opening: Symmetrical Variation", "white", "c4 c5 Nf3 Nc6 Nc3 g6 e3 Nf6 d4 cxd4 exd4 d5 cxd5 Nxd5"],
  ["Queen's Gambit Accepted", "QGA", 4, "D27", "Queen's Gambit Accepted: Furman Variation", "black", "d4 d5 c4 dxc4 Nf3 Nf6 e3 e6 Bxc4 c5 O-O a6 dxc5 Bxc5"],
  ["French: Classical", "French Classical", 6, "C11", "French Defense: Steinitz Variation, Boleslavsky Variation", "black", "e4 e6 d4 d5 Nc3 Nf6 e5 Nfd7 f4 c5 Nf3 Nc6 Be3 a6"],
  ["Jobava London", "Jobava London", 5, "D01", "Rapport-Jobava System", "white", "d4 d5 Nc3 Nf6 Bf4 e6 Nb5 Na6 e3 Be7 Nf3 O-O h4 c6"],
  ["Wayward Queen Attack", "Wayward Queen", 3, "C20", "King's Pawn Game: Wayward Queen Attack", "white", "e4 e5 Qh5 Nc6 Bc4 g6 Qf3 Nf6 Ne2 Bg7 d3 O-O Nbc3"],
  ["Fried Liver Attack", "Fried Liver", 11, "C57", "Italian Game: Two Knights Defense, Fried Liver Attack", "white", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Nxd5 Nxf7 Kxf7 Qf3 Ke6 Nc3 Nb4 O-O"],
  ["Scotch: Classical", "Scotch Classical", 8, "C45", "Scotch Game: Classical Variation", "white", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Bc5 Be3 Qf6 c3 Nge7 Bc4 Ne5"],
  ["Modern Defense", "Modern", 5, "B06", "Modern Defense: Standard Defense", "black", "e4 g6 d4 Bg7 Nc3 d6 Be3 a6 Qd2 b5 f3 Nd7 h4 h5"],
  ["Sicilian: O'Kelly", "O'Kelly", 4, "B28", "Sicilian Defense: O'Kelly Variation, Venice System", "black", "e4 c5 Nf3 a6 c3 d5 exd5 Qxd5 d4 e6 Be3 cxd4 cxd4 Nf6"],
  ["Caro-Kann: Two Knights", "Caro 2 Knights", 5, "B11", "Caro-Kann Defense: Two Knights Attack, Mindeno Variation, Exchange Line", "black", "e4 c6 Nc3 d5 Nf3 Bg4 h3 Bxf3 Qxf3 e6 Be2 Nf6 O-O Nbd7"],
  ["Grob Opening", "Grob", 1, "A00", "Grob Opening: Keene Defense", "white", "g4 d5 Bg2 c6 h3 e5 d4 e4 c4"],
  ["Blackmar-Diemer Gambit", "Blackmar-Diemer", 3, "D00", "Blackmar-Diemer Gambit", "white", "d4 d5 e4 dxe4 Nc3 Nf6 f3 exf3 Nxf3 g6 Bc4 Bg7 O-O O-O"],
  ["Four Knights: Spanish", "4 Knights Span.", 7, "C49", "Four Knights Game: Spanish Variation, Symmetrical Variation", "white", "e4 e5 Nf3 Nc6 Nc3 Nf6 Bb5 Bb4 O-O O-O d3 d6 Bg5 Bxc3"],
  ["Ruy Lopez: Steinitz", "Steinitz", 6, "C62", "Ruy Lopez: Steinitz Defense", "black", "e4 e5 Nf3 Nc6 Bb5 d6 d4 Bd7 Nc3 exd4 Nxd4 g6 Be3 Bg7"],
  ["French: Rubinstein", "Rubinstein", 6, "C10", "French Defense: Rubinstein Variation, Blackburne Defense", "black", "e4 e6 d4 d5 Nc3 dxe4 Nxe4 Nd7 Nf3 Ngf6 Nxf6 Nxf6 Bd3 c5"],
  ["Slav: Exchange", "Slav Exchange", 5, "D10", "Slav Defense: Exchange Variation", "black", "d4 d5 c4 c6 cxd5 cxd5 Nc3 Nf6 Bf4 Nc6 e3 a6 Bd3 Bg4"],
  ["Sicilian: Kan", "Kan", 8, "B42", "Sicilian Defense: Kan Variation, Polugaevsky Variation", "black", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 a6 Bd3 Bc5 Nb3 Be7 Qg4 g6"],
  ["Scandinavian: Valencian", "Valencian", 6, "B01", "Scandinavian Defense: Valencian Variation, Main Line", "black", "e4 d5 exd5 Qxd5 Nc3 Qd8 d4 Nf6 Nf3 Bg4 h3 Bxf3 Qxf3 c6"],
  ["Two Knights Defense", "Two Knights", 6, "C54", "Italian Game: Classical Variation, Giuoco Pianissimo", "black", "e4 e5 Nf3 Nc6 Bc4 Nf6 d3 Bc5 c3 d6 O-O O-O Re1 a5"],
  ["Colle System", "Colle", 5, "D05", "Queen's Pawn Game: Colle System", "white", "d4 d5 Nf3 Nf6 e3 e6 Bd3 c5 b3 Nc6 O-O Bd6 Bb2 O-O"],
  ["Owen Defense", "Owen", 2, "B00", "Owen Defense", "black", "e4 b6 d4 Bb7 Bd3 e6 Nf3 c5 c3 Nf6 Qe2 Be7 O-O Nc6"],
  ["Alekhine: Scandinavian", "Alekhine Scandi", 4, "B02", "Alekhine Defense: Scandinavian Variation", "black", "e4 Nf6 Nc3 d5 e5 Nfd7 d4 c5 f4 cxd4 Nb5 Nc6 Nf3"],
  ["Van Geet Opening", "Van Geet", 1, "A00", "Van Geet Opening", "white", "Nc3 d5 e4 d4 Nce2 e5 Ng3 Be6 Nf3 f6 Bb5 c6 Ba4 Na6"],
  ["Dutch Defense", "Dutch", 2, "A88", "Dutch Defense: Leningrad Variation, Warsaw Variation", "black", "d4 f5 g3 Nf6 Bg2 g6 Nf3 Bg7 O-O O-O c4 d6 Nc3 c6"],
  ["Semi-Slav Defense", "Semi-Slav", 8, "D43", "Semi-Slav Defense: Anti-Moscow Gambit", "black", "d4 d5 c4 c6 Nf3 Nf6 Nc3 e6 Bg5 h6 Bh4 dxc4 e4 g5"],
  ["Trompowsky Attack", "Trompowsky", 3, "A45", "Trompowsky Attack", "white", "d4 Nf6 Bg5 Ne4 Bf4 c5 f3 Qa5 c3 Nf6 d5 Qb6 Bc1 e6"],
  ["Albin Countergambit", "Albin", 4, "D09", "Queen's Gambit Declined: Albin Countergambit, Fianchetto Variation", "black", "d4 d5 c4 e5 dxe5 d4 Nf3 Nc6 g3 Nge7 Bg2 Ng6 O-O Ngxe5"],
  ["Stafford Gambit", "Stafford", 6, "C42", "Petrov's Defense: Stafford Gambit Accepted", "black", "e4 e5 Nf3 Nf6 Nxe5 Nc6 Nxc6 dxc6 d3 Bc5 Be2 h5 c3 Ng4"],
  ["Budapest Gambit", "Budapest", 4, "A52", "Indian Defense: Budapest Gambit Accepted, Main Line, Rubinstein Variation", "black", "d4 Nf6 c4 e5 dxe5 Ng4 Bf4 Nc6 Nf3 Bb4 Nbd2 Qe7 e3 Ngxe5"],
  ["Sicilian: Taimanov", "Taimanov", 8, "B48", "Sicilian Defense: Taimanov Variation, Bastrikov Variation, English Attack", "black", "e4 c5 Nf3 e6 d4 cxd4 Nxd4 Nc6 Nc3 Qc7 Be3 a6 Qd2 Nf6"],
  ["Nimzo-Larsen Attack", "Nimzo-Larsen", 2, "A01", "Nimzo-Larsen Attack: Modern Variation", "white", "b3 e5 Bb2 Nc6 e3 Nf6 Bb5 Bd6 Na3 Na5 Be2 a6 c4 O-O"],
  ["Sicilian: Bowdler", "Bowdler", 3, "B20", "Sicilian Defense: Bowdler Attack", "black", "e4 c5 Bc4 e6 Qe2 Nc6 c3"],
  ["Hungarian Defense", "Hungarian", 6, "C50", "Italian Game: Hungarian Defense", "black", "e4 e5 Nf3 Nc6 Bc4 Be7 d4 d6 dxe5 dxe5 Qxd8 Bxd8 Nc3 Nf6"],
  ["Caro-Kann: Tartakower", "Tartakower", 10, "B15", "Caro-Kann Defense: Tartakower Variation", "black", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Nf6 Nxf6 exf6 c3 Bd6 Bd3 O-O Qc2 Re8"],
  ["Pirc Defense", "Pirc", 2, "B09", "Pirc Defense: Austrian Attack, Weiss Variation", "black", "e4 d6 d4 Nf6 Nc3 g6 f4 Bg7 Nf3 O-O Bd3 Na6 O-O c5"],
  ["Ruy Lopez: Morphy", "Ruy Lopez", 6, "C88", "Ruy Lopez: Closed", "black", "e4 e5 Nf3 Nc6 Bb5 a6 Ba4 Nf6 O-O Be7 Re1 b5 Bb3 d6"],
  ["Nimzowitsch: Scandi", "Nimzowitsch", 4, "B00", "Nimzowitsch Defense: Scandinavian Variation, Advance Variation", "black", "e4 Nc6 d4 d5 e5 Bf5 c3 e6 Bd3 Nge7 Ne2"],
  ["French: Tarrasch", "French Tarrasch", 5, "C07", "French Defense: Tarrasch Variation, Chistyakov Defense", "black", "e4 e6 d4 d5 Nd2 c5 exd5 Qxd5 Ngf3 cxd4 Bc4 Qd6 O-O Nf6"],
  ["From's Gambit", "From's Gambit", 2, "A02", "Bird Opening: From's Gambit, Lasker Variation", "black", "f4 e5 fxe5 d6 exd6 Bxd6 Nf3 g5 g3 g4 Nh4 Ne7 d4 Ng6"],
  ["English: Rev. Sicilian", "Rev. Sicilian", 3, "A29", "English Opening: King's English Variation, Four Knights Variation, Fianchetto Line, with Nb6", "white", "c4 e5 Nc3 Nf6 Nf3 Nc6 g3 d5 cxd5 Nxd5 Bg2 Nb6 O-O Be7"],
  ["King's Gambit Declined", "KG Declined", 4, "C30", "King's Gambit Declined: Miles Defense", "white", "e4 e5 f4 Nc6 Nf3 f5 exf5 e4 Ne5"],
  ["Sicilian: Smith-Morra", "Smith-Morra", 3, "B21", "Sicilian Defense: Smith-Morra Gambit Accepted, Paulsen Formation", "black", "e4 c5 d4 cxd4 c3 dxc3 Nxc3 Nc6 Nf3 e6 Bc4 a6 O-O Nge7"],
  ["Four Knights: Italian", "4 Knights Ital.", 7, "C47", "Four Knights Game: Italian Variation", "white", "e4 e5 Nf3 Nc6 Bc4 Nf6 Nc3 Nxe4 Nxe4 d5 Bd3 dxe4 Bxe4 Bd6"],
  ["Scandinavian: Main Line", "Scandi Main", 6, "B01", "Scandinavian Defense: Main Line, Mieses Variation", "black", "e4 d5 exd5 Qxd5 Nc3 Qa5 d4 Nf6 Nf3 c6 Bc4 Bf5 Bd2 e6"],
  ["Ruy Lopez: Classical", "Ruy Classical", 6, "C64", "Ruy Lopez: Classical Variation", "white", "e4 e5 Nf3 Nc6 Bb5 Bc5 O-O Nd4 Nxd4 Bxd4 c3 Bb6 d4 c6"],
  ["French: Exchange", "French Exchange", 7, "C01", "French Defense: Exchange Variation", "black", "e4 e6 d4 d5 exd5 exd5 Nf3 Nf6 Bd3 Bd6 O-O O-O Bg5 Bg4"],
  ["Caro-Kann: Classical", "Caro Classical", 8, "B19", "Caro-Kann Defense: Classical Variation", "black", "e4 c6 d4 d5 Nc3 dxe4 Nxe4 Bf5 Ng3 Bg6 h4 h6 Nf3 Nd7"],
  ["Accelerated London", "Accel. London", 3, "D00", "Queen's Pawn Game: Accelerated London System", "white", "d4 d5 Bf4 Nf6 e3 c5 c3 Nc6 Nd2 Bf5 Ngf3 Qb6 Nh4 Bd7"],
  ["Vienna Gambit", "Vienna Gambit", 5, "C29", "Vienna Game: Vienna Gambit, Breyer Variation", "white", "e4 e5 Nc3 Nf6 f4 d5 fxe5 Nxe4 Nf3 Be7 Qe2 Nxc3 dxc3 c5"],
  ["Scotch Game", "Scotch Game", 5, "C45", "Scotch Game: Mieses Variation", "white", "e4 e5 Nf3 Nc6 d4 exd4 Nxd4 Nf6 Nxc6 bxc6 e5 Qe7 Qe2 Nd5"],
  ["Italian: Knight Attack", "Knight Attack", 7, "C58", "Italian Game: Two Knights Defense, Polerio Defense, Bishop Check Line", "white", "e4 e5 Nf3 Nc6 Bc4 Nf6 Ng5 d5 exd5 Na5 Bb5 c6 dxc6 bxc6"],
  ["Chigorin Defense", "Chigorin", 4, "D07", "Queen's Gambit Declined: Chigorin Defense, Modern Gambit", "black", "d4 d5 c4 Nc6 Nc3 dxc4 Nf3 Nf6 e4 Bg4 Be3 e6 Bxc4 Bb4"],
  ["Sicilian: Rossolimo", "Rossolimo", 5, "B31", "Sicilian Defense: Nyezhmetdinov-Rossolimo Attack, Fianchetto Variation", "black", "e4 c5 Nf3 Nc6 Bb5 g6 O-O Bg7 Re1 Nf6 e5 Nd5 Nc3 Nc7"],
].map(([name, short, key, eco, variation, side, m]) => ({ name, short, key, eco, variation, turned: side === "black", moves: m.split(" ") }));

// ---- a small chess engine: plays SAN moves on a 64-square board (row 0 is rank 8)
const START = "rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR".split("");
const isWhite = p => p === p.toUpperCase();
function reach(b, i, to, white, type, cap) {
  const r0 = i >> 3,
    c0 = i & 7,
    r1 = to >> 3,
    c1 = to & 7,
    dr = r1 - r0,
    dc = c1 - c0,
    tgt = b[to];
  if (tgt !== "." && isWhite(tgt) === white) return false;
  if (type === "P") {
    const dir = white ? -1 : 1;
    return cap
      ? Math.abs(dc) === 1 && dr === dir
      : dc === 0 && tgt === "." && (dr === dir || (dr === 2 * dir && r0 === (white ? 6 : 1) && b[i + 8 * dir] === "."));
  }
  if (type === "N") return Math.abs(dr * dc) === 2;
  if (type === "K") return Math.max(Math.abs(dr), Math.abs(dc)) === 1;
  const diag = Math.abs(dr) === Math.abs(dc),
    line = dr === 0 || dc === 0;
  if (!((type !== "R" && diag) || (type !== "B" && line))) return false;
  const sr = Math.sign(dr),
    sc = Math.sign(dc);
  for (let r = r0 + sr, c = c0 + sc; r !== r1 || c !== c1; r += sr, c += sc) if (b[r * 8 + c] !== ".") return false;
  return true;
}
function move(b, san, white) {
  const s = san.replace(/[+#!?]/g, ""),
    o = white ? 56 : 0;
  if (s[0] === "O") {
    const long = s === "O-O-O",
      kt = long ? 2 : 6,
      rf = long ? 0 : 7,
      rt = long ? 3 : 5;
    b[o + kt] = b[o + 4];
    b[o + 4] = ".";
    b[o + rt] = b[o + rf];
    b[o + rf] = ".";
    return [o + 4, o + kt];
  }
  const type = /^[KQRBN]/.test(s) ? s[0] : "P",
    ch = s.replace(/^[KQRBN]/, "").replace("x", ""),
    to = (8 - +ch[ch.length - 1]) * 8 + FILES.indexOf(ch[ch.length - 2]),
    hint = ch.slice(0, -2);
  let from = -1;
  for (let i = 0; i < 64 && from < 0; i++) {
    const p = b[i];
    if (p === "." || isWhite(p) !== white || p.toUpperCase() !== type) continue;
    if (hint && (/[a-h]/.test(hint) ? (i & 7) !== FILES.indexOf(hint) : i >> 3 !== 8 - +hint)) continue;
    if (reach(b, i, to, white, type, s.includes("x"))) from = i;
  }
  if (from < 0) throw new Error("bad move " + san);
  if (type === "P" && (from & 7) !== (to & 7) && b[to] === ".") b[(from >> 3) * 8 + (to & 7)] = ".";
  b[to] = b[from];
  b[from] = ".";
  return [from, to];
}
const boardAt = (moves, n) => {
  const b = START.slice();
  let last = null;
  for (let i = 0; i < n; i++) last = move(b, moves[i], i % 2 === 0);
  return { b, last };
};
// all moves so far; a no-break space keeps each number with its move when the text wraps
const sayMoves = (moves, upto) =>
  moves
    .slice(0, upto)
    .map((san, i) => (i % 2 ? san : i / 2 + 1 + ".\u00a0" + san))
    .join(" ") || "Start position";

// ---- colorways: COLORWAY, at the top of this file, picks one of them
// ground: card, ink: names, soft: moves and coordinates, pale/deep: squares, from/to: last move, button/label: Play
// prettier-ignore
const COLORWAYS = [
  { name: "Ice blue", ground: "#CFE0F6", ink: "#10234A", soft: "#41577F", pale: "#F7FAFF", deep: "#5F84BD", from: "#FBE3A8", to: "#F5C95B", button: "#10234A", label: "#FFFFFF" },
  { name: "Royal navy", ground: "#1D2C55", ink: "#FFFFFF", soft: "#B9C6E4", pale: "#EDF1FA", deep: "#5B77B5", from: "#F6DFA6", to: "#F2C75C", button: "#EDF1FA", label: "#1D2C55" },
  { name: "Burgundy", ground: "#4A1A2C", ink: "#FFF3EE", soft: "#E0B9BC", pale: "#F8ECE8", deep: "#A4566B", from: "#F9D9BE", to: "#F2B48A", button: "#F8ECE8", label: "#4A1A2C" },
  { name: "Porcelain", ground: "#F4F5F8", ink: "#14161D", soft: "#5C6270", pale: "#FFFFFF", deep: "#8E99AE", from: "#CFE2FB", to: "#7DB4F5", button: "#14161D", label: "#FFFFFF" },
  { name: "Black and white", ground: "#0E0E10", ink: "#FFFFFF", soft: "#B4B8C0", pale: "#F5F5F7", deep: "#2E2F34", from: "#BBD9F7", to: "#8EC5FF", button: "#FFFFFF", label: "#0E0E10" },
];
const C = COLORWAYS.find(c => c.name === COLORWAY) ?? COLORWAYS[0];
const both = color => ({ light: color, dark: color }); // the same in light and dark mode

// ---- drawing
// flat piece silhouettes, drawn in a 0...1 box
const poly = pts => [["M", ...pts[0]], ...pts.slice(1).map(p => ["L", ...p]), ["Z"]];
// prettier-ignore
const PIECES = {
  p: [["A", 0.5, 0.3, 0.14, 0, 360], ...poly([[0.42, 0.44], [0.58, 0.44], [0.76, 0.84], [0.24, 0.84]])],
  r: poly([[0.25, 0.84], [0.33, 0.42], [0.28, 0.42], [0.28, 0.2], [0.38, 0.2], [0.38, 0.28], [0.46, 0.28], [0.46, 0.2], [0.54, 0.2], [0.54, 0.28], [0.62, 0.28], [0.62, 0.2], [0.72, 0.2], [0.72, 0.42], [0.67, 0.42], [0.75, 0.84]]),
  n: poly([[0.26, 0.84], [0.3, 0.64], [0.3, 0.5], [0.4, 0.4], [0.32, 0.34], [0.36, 0.18], [0.46, 0.26], [0.56, 0.14], [0.6, 0.28], [0.74, 0.42], [0.76, 0.62], [0.74, 0.84]]),
  b: [["A", 0.5, 0.13, 0.05, 0, 360], ...poly([[0.5, 0.2], [0.63, 0.38], [0.55, 0.6], [0.7, 0.84], [0.3, 0.84], [0.45, 0.6], [0.37, 0.38]])],
  q: poly([[0.22, 0.84], [0.16, 0.3], [0.34, 0.54], [0.4, 0.22], [0.5, 0.5], [0.6, 0.22], [0.66, 0.54], [0.84, 0.3], [0.78, 0.84]]),
  k: poly([[0.46, 0.1], [0.54, 0.1], [0.54, 0.18], [0.62, 0.18], [0.62, 0.26], [0.54, 0.26], [0.54, 0.34], [0.72, 0.44], [0.72, 0.58], [0.7, 0.7], [0.78, 0.72], [0.78, 0.84], [0.22, 0.84], [0.22, 0.72], [0.3, 0.7], [0.28, 0.58], [0.28, 0.44], [0.46, 0.34]]),
};
const LEFT = { maxWidth: "infinity", frameAlign: "leading" };
const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: C.ink, lineLimit: 1, ...o });
const dim = (s, font = 13, o = {}) => t(s, font, "regular", { color: both(C.soft), ...o });

// Text that changes with the move: iOS would slide and stretch it from the old words to the new ones, which looks like
// a jump. So such a text has an id of its own for each position (`fresh`), and is swapped in place, at once (`quick`).
const quick = ply => ({ animation: { curve: "linear", duration: 0.05, value: ply } });
const fresh = (key, ply) => ({ id: key + ply, transition: "opacity" });
const today = ctx => dayOf(ctx.now, ctx.timeZone);
// The opening follows the day. `shift` holds how far the person has gone on or back with the opening buttons,
// so each new day shows the one after the opening that they left off on.
const openIndex = ctx => (((today(ctx) + (ctx.state?.shift ?? 0)) % OPEN.length) + OPEN.length) % OPEN.length;
const plyNow = ctx => {
  const o = OPEN[openIndex(ctx)],
    L = o.moves.length,
    st = ctx.state;
  if (st.day !== today(ctx)) return 0; // a new day starts from the first position, ready for Play
  if (st.start != null) return Math.max(0, Math.min(L, Math.floor((ctx.now - st.start) / STEP) + 1));
  return st.ply ?? 0;
};

// coordinate letters and figures as thin strokes: y 0 is the top of a figure, 1 the baseline
const ring = (x, y, r, from = 0, to = 360) => [
  ["M", x + r * Math.cos((from * Math.PI) / 180), y + r * Math.sin((from * Math.PI) / 180)],
  ["A", x, y, r, from, to],
];
const bowl = ring(0.3, 0.69, 0.3);
// prettier-ignore
const MARKS = {
  a: [...bowl, ["M", 0.6, 0.38], ["L", 0.6, 1]], b: [["M", 0, 0], ["L", 0, 1], ...bowl], c: ring(0.3, 0.69, 0.3, 50, 310), d: [...bowl, ["M", 0.6, 0], ["L", 0.6, 1]],
  e: [["M", 0, 0.69], ["L", 0.6, 0.69], ...ring(0.3, 0.69, 0.3, 50, 360)], f: [["M", 0.52, 0.04], ["Q", 0.22, -0.06, 0.22, 0.3], ["L", 0.22, 1], ["M", 0, 0.4], ["L", 0.46, 0.4]],
  g: [...bowl, ["M", 0.6, 0.38], ["L", 0.6, 1.02], ["Q", 0.6, 1.32, 0.3, 1.32], ["Q", 0.12, 1.32, 0.05, 1.2]], h: [["M", 0, 0], ["L", 0, 1], ["M", 0, 0.68], ["Q", 0, 0.38, 0.29, 0.38], ["Q", 0.56, 0.38, 0.56, 0.68], ["L", 0.56, 1]],
  1: [["M", 0.12, 0.2], ["L", 0.36, 0], ["L", 0.36, 1]], 2: [["M", 0.03, 0.27], ["C", 0.05, -0.1, 0.58, -0.1, 0.56, 0.28], ["C", 0.55, 0.5, 0.2, 0.72, 0.02, 1], ["L", 0.6, 1]],
  3: [["M", 0.05, 0], ["L", 0.55, 0], ["L", 0.27, 0.39], ["C", 0.7, 0.36, 0.7, 1, 0.3, 1], ["C", 0.15, 1, 0.06, 0.93, 0.02, 0.8]], 4: [["M", 0.45, 1], ["L", 0.45, 0], ["L", 0, 0.7], ["L", 0.62, 0.7]],
  5: [["M", 0.54, 0], ["L", 0.12, 0], ["L", 0.07, 0.44], ["C", 0.3, 0.3, 0.6, 0.42, 0.58, 0.68], ["C", 0.56, 1.06, 0.1, 1.08, 0.02, 0.82]], 6: [["M", 0.46, 0], ["L", 0.07, 0.55], ...ring(0.3, 0.71, 0.29)],
  7: [["M", 0.02, 0], ["L", 0.58, 0], ["L", 0.2, 1]], 8: [...ring(0.3, 0.24, 0.23), ...ring(0.3, 0.74, 0.27)],
};
const r3 = n => Math.round(n * 1000) / 1000;
// moves a drawing to (x, y) at size k. A circle gets its own start, so that no line runs to it from the shape before
const put = (d, x, y, k) =>
  d.flatMap(([c, ...n]) =>
    c !== "A"
      ? [[c, ...n.map((v, i) => r3((i % 2 ? y : x) + v * k))]]
      : [["A", r3(x + n[0] * k), r3(y + n[1] * k), r3(n[2] * k), n[3], n[4]]],
  );
// a piece on column `col` of a row: across, the frame is the whole row; down, it is one square
const inRow = (d, col) =>
  d.map(([c, ...n]) =>
    c === "A"
      ? ["A", r3((col + n[0]) / 8), n[1], n[2], n[3], n[4]]
      : [c, ...n.map((v, i) => (i % 2 ? v : r3((col + v) / 8)))],
  );
const lead = d => (d[0][0] === "A" ? [["M", d[0][1] + d[0][3], d[0][2]], ...d] : d);
const ALL = Array.from({ length: 64 }, (_, i) => i),
  PALE = ALL.map(i => (((i >> 3) + (i & 7)) % 2 === 0 ? 1 : 0)); // the light squares

// the squares whose piece changes at any move of a line
const BUSY = new Map();
const busySquares = o => {
  if (!BUSY.has(o.name)) {
    const boards = Array.from({ length: o.moves.length + 1 }, (_, n) => boardAt(o.moves, n).b);
    BUSY.set(
      o.name,
      ALL.filter(i => boards.some(b => b[i] !== boards[0][i])),
    );
  }
  return BUSY.get(o.name);
};

// sq: one square, edge: the strip for the coordinates, h: the height of a figure
const board = (o, ply, sq, edge, h) => {
  const { b, last } = boardAt(o.moves, ply),
    busy = busySquares(o),
    // a defense is seen from Black's side: the board turns by half, so each square swaps with its opposite
    at = i => (o.turned ? 63 - i : i),
    size = sq * 8,
    full = size + edge,
    S = { width: size, height: size };
  // each piece has an outline in the other color, so it stays clear on black and on white squares
  const draw = (d, white, frame = {}) => [
    Path({ d, ...frame, stroke: white ? "#0B0B0D" : "#FFFFFF", lineWidth: r3(sq * 0.11) }),
    Path({ d, ...frame, fill: white ? "#FFFFFF" : "#0B0B0D" }),
  ];
  // Nothing may flash but the piece that moves. So the men that never move in this line are a few drawings that
  // stay the same, and each square where something happens has a place of its own, in a fixed order.
  // The men that never move in this line stay the same drawing in every position. Each row has its own, in a frame
  // as tall as a square, which keeps the numbers short: the iPhone limits the memory of a widget.
  const still = ALL.slice(0, 8).flatMap(row =>
    [false, true].flatMap(white => {
      const d = ALL.filter(
        i => at(i) >> 3 === row && !busy.includes(i) && b[i] !== "." && isWhite(b[i]) === white,
      ).flatMap(i => inRow(lead(PIECES[b[i].toLowerCase()]), at(i) & 7));
      return d.length ? draw(d, white, { width: size, height: sq, offset: { x: 0, y: row * sq } }) : [];
    }),
  );
  const moving = busy.map(i =>
    b[i] === "."
      ? Spacer({ id: "s" + i })
      : ZStack(
          {
            id: "s" + i + b[i],
            transition: "opacity",
            width: sq,
            height: sq,
            offset: { x: (at(i) & 7) * sq, y: (at(i) >> 3) * sq },
          },
          draw(lead(PIECES[b[i].toLowerCase()]), isWhite(b[i])), // the two shapes fill the square
        ),
  );
  // the squares of the last move only change color, so nothing slides
  const squares = PALE.map((v, i) => (at(i) === last?.[1] ? C.to : at(i) === last?.[0] ? C.from : v));
  const marks = ALL.slice(0, 8).flatMap(k => [
    ...put(MARKS[o.turned ? k + 1 : 8 - k], (edge * 0.36 - h * 0.3) / full, (sq * (k + 0.5) - h / 2) / full, h / full),
    ...put(
      MARKS[FILES[o.turned ? 7 - k : k]],
      (edge + sq * (k + 0.5) - h * 0.3) / full,
      (size + edge * 0.56 - h * 0.45) / full,
      h / full,
    ),
  ]);
  return ZStack(
    {
      align: "topTrailing",
      width: full,
      height: full,
      label:
        "Chess board, " +
        o.name +
        ", after " +
        ply +
        " half-moves, " +
        (o.turned ? "Black" : "White") +
        " at the bottom",
      animation: { curve: "linear", duration: 0.2, value: ply },
    },
    ZStack(
      { ...S, id: o.short, align: "topLeading", background: C.deep, cornerRadius: 3 },
      Dots({ data: squares, columns: 8, gap: 0, shape: "square", color: C.pale, empty: C.deep, ...S }),
      still,
      moving,
    ),
    Path({
      d: marks,
      width: full,
      height: full,
      stroke: C.soft,
      lineWidth: r3(Math.max(0.9, h * 0.13)),
      lineCap: "round",
    }),
  );
};

// Play, then Playing while the line runs (a plain sign that takes no tap), then Replay at its last move
const MODES = {
  play: { icon: "play", word: "Play", label: "Play the main line" },
  playing: { icon: "dots-three", word: "Playing", label: "Playing the main line" },
  replay: { icon: "arrow-counter-clockwise", word: "Replay", label: "Replay the main line" },
};
const modeOf = (ctx, o) => {
  if (plyNow(ctx) >= o.moves.length) return "replay";
  return ctx.state.start != null && ctx.state.day === today(ctx) ? "playing" : "play";
};
// tight: the narrow column of the medium size, where the arrows stand beside it
const playBtn = (ctx, o, h = 36, tight = false) => {
  const mode = modeOf(ctx, o),
    { icon, word } = MODES[mode],
    busy = mode === "playing",
    color = busy ? C.ink : C.label,
    look = busy ? { border: { color: C.ink + "40", width: 1 } } : { background: C.button };
  const face = HStack(
    { spacing: tight ? 4 : 6, height: h, maxWidth: "infinity", cornerRadius: 12, ...look },
    Spacer({ minLength: 0 }),
    Icon(icon, { font: tight ? 13 : 17, weight: "semibold", color }),
    t(word, tight ? 13 : 15, "semibold", { color, padding: { trailing: 4 } }),
    Spacer({ minLength: 0 }),
  );
  return busy ? face : Button({ action: "play" }, face);
};
const stepBtn = (icon, label, d, can, w = 36) =>
  Button(
    { action: "step", args: { d }, hidden: !can },
    Icon(icon, {
      label,
      font: 15,
      color: C.ink,
      width: w,
      height: w,
      border: { color: C.ink + (can ? "40" : "1F"), width: 1 },
      cornerRadius: 12,
    }),
  );
const openingBtn = (icon, label, d, w = 36) =>
  Button(
    { action: "opening", args: { d } },
    Icon(icon, {
      label,
      font: 15,
      color: C.ink,
      width: w,
      height: w,
      border: { color: C.ink + "40", width: 1 },
      cornerRadius: 12,
    }),
  );
const before = w => openingBtn("skip-back", "Previous opening", -1, w),
  after = w => openingBtn("skip-forward", "Next opening", 1, w);
// The inner arrows step one move at a time; a tap on one also stops a line that is playing, at that move.
// wide: the outer buttons change the opening. The medium size has them beside the name.
const controls = (ctx, o, h = 36, tight = false, wide = false) =>
  HStack(
    { spacing: 8, maxWidth: "infinity" },
    wide && before(36),
    stepBtn("caret-left", "Back one move", -1, plyNow(ctx) > 0, tight ? h : 36),
    playBtn(ctx, o, h, tight),
    stepBtn("caret-right", "Forward one move", 1, plyNow(ctx) < o.moves.length, tight ? h : 36),
    wide && after(36),
  );
const status = (ctx, o, ply) =>
  ply > 0
    ? "Move " + Math.ceil(ply / 2) + "/" + Math.ceil(o.moves.length / 2)
    : o.eco + " · " + Math.ceil(o.moves.length / 2) + " moves";

widget = {
  layout: 2,
  initialState: { day: null, start: null, ply: null, shift: 0 },
  refreshMinutes: 720,
  leftOut: { small: ["step", "opening"] },
  actions: {
    play(ctx) {
      ctx.state.day = today(ctx);
      ctx.state.start = Math.ceil((ctx.now + LEAD) / 1000) * 1000; // until then the board shows the start position
      ctx.state.ply = null;
    },
    // to the next opening of the list, or back to the one before it; it starts at its first position
    opening(ctx, args) {
      const n = OPEN.length;
      ctx.state.shift = ((((ctx.state.shift ?? 0) + (args?.d ?? 1)) % n) + n) % n;
      ctx.state.day = today(ctx);
      ctx.state.start = null;
      ctx.state.ply = 0;
    },
    step(ctx, args) {
      const o = OPEN[openIndex(ctx)],
        n = Math.max(0, Math.min(o.moves.length, plyNow(ctx) + (args?.d ?? 1)));
      ctx.state.day = today(ctx);
      ctx.state.start = null;
      ctx.state.ply = n;
    },
  },
  timeline(ctx) {
    const st = ctx.state,
      playing = st.start != null && st.day === today(ctx);
    // fewer entries while a line plays: the iPhone limits the memory of a widget
    const out = midnights(ctx.now, playing ? 1 : 2);
    if (playing)
      for (let k = 0; k < OPEN[openIndex(ctx)].moves.length; k++)
        if (st.start + STEP * k > ctx.now) out.push({ at: st.start + STEP * k, state: {} });
    return out.sort((a, b) => a.at - b.at);
  },
  render(ctx) {
    const f = ctx.family,
      o = OPEN[openIndex(ctx)],
      ply = plyNow(ctx),
      beat = openIndex(ctx) * 100 + ply, // a number of its own for each opening and position
      root = {
        containerBackground: { linear: [both(C.ground), both(C.ground)] },
        color: C.ink,
        tint: C.ink,
        design: "rounded",
        lineGap: 3,
        padding: 4,
        maxWidth: "infinity",
        maxHeight: "infinity",
      };
    const name = (size, o2 = {}) =>
      t(o.name, size, "bold", { color: C.ink, accentable: true, minScale: 0.75, ...LEFT, ...o2 });
    // the slot has a fixed height, so nothing below it moves while the line plays
    const moves = (lines, height, o2 = {}) =>
      dim(sayMoves(o.moves, ply), 13, {
        ...fresh("m", beat),
        lineLimit: lines,
        minScale: 0.8,
        lineGap: 0,
        maxWidth: "infinity",
        height,
        frameAlign: "topLeading",
        ...o2,
      });
    if (f === "small") {
      const mode = modeOf(ctx, o),
        face = VStack(
          { align: "leading", spacing: 6 },
          board(o, ply, 11, 10, 6.5),
          HStack(
            { spacing: 6, maxWidth: "infinity" },
            t(o.short, 13, "bold", { color: C.ink, minScale: 0.8, ...LEFT }),
            Icon(MODES[mode].icon, { label: MODES[mode].label, font: 13, weight: "semibold", color: C.ink }),
          ),
        );
      return VStack(
        { ...root, align: "leading", spacing: 6 },
        mode === "playing" ? face : Button({ action: "play", style: "plain" }, face),
      );
    }
    if (f === "medium")
      return HStack(
        { ...root, padding: { horizontal: 4, vertical: 2 }, align: "center", spacing: 12 },
        board(o, ply, 14, 10, 7),
        VStack(
          { align: "leading", spacing: 5, maxWidth: "infinity", maxHeight: "infinity" },
          HStack(
            { spacing: 8, height: 32, ...quick(beat) },
            name(13, { lineLimit: 2, lineGap: 0, minScale: 0.7, fontWidth: "condensed", ...fresh("n", beat - ply) }),
            before(32),
            after(32),
          ),
          // a long line takes smaller type, so that its last moves still fit
          ZStack(
            quick(beat),
            sayMoves(o.moves, o.moves.length).length > 66
              ? moves(4, 52, { font: 11, fontWidth: "condensed" })
              : moves(3, 52, { fontWidth: "condensed" }),
          ),
          controls(ctx, o, 32, true),
        ),
      );
    const bar = Progress({
      value: ply,
      total: o.moves.length,
      tint: C.ink,
      label: "Move " + ply + " of " + o.moves.length,
    });
    if (f === "large")
      return VStack(
        { ...root, align: "center", spacing: 8 },
        board(o, ply, 22, 14, 8.5),
        VStack(
          { align: "leading", spacing: 8, maxWidth: "infinity", ...quick(beat) },
          HStack(
            { spacing: 8 },
            name(17, fresh("n", beat - ply)),
            dim(status(ctx, o, ply), 13, { fixedSize: true, ...fresh("c", beat) }),
          ),
          moves(2, 34),
        ),
        bar,
        controls(ctx, o, 36, false, true),
      );
    const next = [1, 2, 3].map(k => OPEN[(openIndex(ctx) + k) % OPEN.length].name);
    if (f === "extraLarge")
      return VStack(
        { ...root, align: "center", spacing: 8 },
        board(o, ply, 32, 15, 9.5),
        VStack(
          { align: "leading", spacing: 8, maxWidth: "infinity", ...quick(beat) },
          HStack(
            { spacing: 8, height: 25 },
            name(20, fresh("n", beat - ply)),
            dim(status(ctx, o, ply), 13, { fixedSize: true, ...fresh("c", beat) }),
          ),
          moves(2, 34),
        ),
        bar,
        controls(ctx, o, 40, false, true),
        VStack(
          { align: "leading", spacing: 8, maxWidth: "infinity" },
          dim("Coming up", 13),
          next.map(n => t(n, 15, "semibold", LEFT)),
        ),
      );
    // extraWide: two equal columns
    return HStack(
      { ...root, align: "top", spacing: 32 },
      VStack({ align: "center", maxWidth: "infinity" }, board(o, ply, 37, 16, 10)),
      VStack(
        { align: "leading", spacing: 8, maxWidth: "infinity", maxHeight: "infinity" },
        name(28),
        dim(status(ctx, o, ply), 15, LEFT),
        dim(o.variation.slice(o.variation.indexOf(": ") + 2), 13, { lineLimit: 2, minScale: 0.7, ...LEFT }),
        ZStack(quick(beat), moves(2, 34)), // only the moves here: this size is the nearest to the memory limit
        bar,
        Spacer(),
        dim("Coming up", 13),
        // one text for the three names: this size is the nearest to the memory limit of a widget
        t(next.join("\n"), 15, "semibold", { lineLimit: 3, lineGap: 5, ...LEFT }),
        controls(ctx, o, 40, false, true),
      ),
    );
  },
  extraWide: ctx => widget.render({ ...ctx, family: "extraWide" }),
  lockScreen: {
    circular: ctx => VStack({ spacing: 0 }, Icon("horse", { font: 28, style: "fill" })),
    rectangular: ctx => {
      const o = OPEN[openIndex(ctx)];
      return VStack(
        { align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
        Text(o.name, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.7 }),
        Text(sayMoves(o.moves, Math.min(o.key, 5)), { font: 15, lineLimit: 1, minScale: 0.7, color: "secondary" }),
        Text(Math.ceil(o.moves.length / 2) + " move main line", { font: 15, lineLimit: 1, color: "secondary" }),
      );
    },
    inline: ctx => Text(OPEN[openIndex(ctx)].name, { lineLimit: 1 }),
  },
};

// Curated chess puzzles. Indexing matches the engine's boardState:
// r = 0 is the 8th rank (Black's home row), r = 7 the 1st rank (White's).
// Loaded via window.wizardChess.setupCustomScenario(pieces, turn) — no engine
// changes needed; the engine's own checkmate detection does the judging.
// 'par' is the number of player moves a solution may take: mate-in-1 puzzles
// have par 1, mate-in-2 puzzles par 2 (solving faster still counts).

export interface PuzzlePiece {
  type: string;
  color: 'w' | 'b';
  r: number;
  c: number;
}

export interface PuzzleScenario {
  id: string;
  playerColor: 'w' | 'b';
  /** Maximum number of player moves for the puzzle to count as solved. */
  par: number;
  pieces: PuzzlePiece[];
}

export const MATE_IN_ONE_PUZZLES: PuzzleScenario[] = [
  {
    id: 'pawn-backrank-white',
    playerColor: 'w',
    par: 1,
    pieces: [
      { type: 'king', color: 'w', r: 4, c: 3 },
      { type: 'rook', color: 'w', r: 7, c: 4 },
      { type: 'king', color: 'b', r: 0, c: 7 },
      { type: 'pawn', color: 'b', r: 1, c: 6 },
      { type: 'pawn', color: 'b', r: 1, c: 7 }
    ]
  },
  {
    id: 'queen-backrank-white',
    playerColor: 'w',
    par: 1,
    pieces: [
      { type: 'king', color: 'w', r: 6, c: 3 },
      { type: 'queen', color: 'w', r: 4, c: 3 },
      { type: 'king', color: 'b', r: 0, c: 0 },
      { type: 'pawn', color: 'b', r: 1, c: 0 },
      { type: 'pawn', color: 'b', r: 1, c: 1 }
    ]
  },
  {
    id: 'queen-takes-black',
    playerColor: 'b',
    par: 1,
    pieces: [
      { type: 'rook', color: 'w', r: 7, c: 3 },
      { type: 'king', color: 'w', r: 7, c: 7 },
      { type: 'pawn', color: 'w', r: 6, c: 6 },
      { type: 'pawn', color: 'w', r: 6, c: 7 },
      { type: 'king', color: 'b', r: 0, c: 0 },
      { type: 'queen', color: 'b', r: 5, c: 3 }
    ]
  },
  {
    // Qb7# — the queen is protected by the king on c6.
    id: 'queen-mate-corner-a8',
    playerColor: 'w',
    par: 1,
    pieces: [
      { type: 'king', color: 'w', r: 2, c: 2 },
      { type: 'queen', color: 'w', r: 2, c: 1 },
      { type: 'king', color: 'b', r: 0, c: 0 }
    ]
  },
  {
    // Qg7# — mirrored corner mate, protected by the king on f6.
    id: 'queen-mate-corner-h8',
    playerColor: 'w',
    par: 1,
    pieces: [
      { type: 'king', color: 'w', r: 2, c: 5 },
      { type: 'queen', color: 'w', r: 2, c: 6 },
      { type: 'king', color: 'b', r: 0, c: 7 }
    ]
  },
  {
    // Qb2# — the black king is trapped against the lower-left corner.
    id: 'queen-mate-corner-a1',
    playerColor: 'w',
    par: 1,
    pieces: [
      { type: 'king', color: 'w', r: 5, c: 2 },
      { type: 'queen', color: 'w', r: 5, c: 1 },
      { type: 'king', color: 'b', r: 7, c: 0 }
    ]
  }
];

// Mate in two. The replies are forced or nearly forced (lone king), so the
// intermediate AI level cannot escape the solution.
export const MATE_IN_TWO_PUZZLES: PuzzleScenario[] = [
  {
    // 1.Kb6! (only reply 1...Kb8) 2.Qd8#. Quick eyes may find 1.Qb7# at once.
    id: 'king-queen-corner',
    playerColor: 'w',
    par: 2,
    pieces: [
      { type: 'king', color: 'w', r: 2, c: 2 },
      { type: 'queen', color: 'w', r: 4, c: 1 },
      { type: 'king', color: 'b', r: 0, c: 0 }
    ]
  },
  {
    // Black king boxed in by its own pawns: White (Ke8, Qd5) has no mate in
    // one but a forced mate in two (verified by test/chess-puzzles.test.mjs).
    id: 'king-queen-back',
    playerColor: 'w',
    par: 2,
    pieces: [
      { type: 'king', color: 'w', r: 0, c: 4 },
      { type: 'queen', color: 'w', r: 3, c: 3 },
      { type: 'king', color: 'b', r: 0, c: 7 },
      { type: 'pawn', color: 'b', r: 1, c: 6 },
      { type: 'pawn', color: 'b', r: 1, c: 7 }
    ]
  }
];

export const ALL_PUZZLES: PuzzleScenario[] = [...MATE_IN_ONE_PUZZLES, ...MATE_IN_TWO_PUZZLES];

const SOLVED_KEY = 'wizard_chess_puzzles_solved';

export function loadSolvedPuzzles(): string[] {
  try {
    const raw = localStorage.getItem(SOLVED_KEY);
    if (raw) {
      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) return arr.filter((x) => typeof x === 'string');
    }
  } catch (e) {
    /* storage unavailable or corrupt */
  }
  return [];
}

/** Marks a puzzle solved; returns the updated list (persistent). */
export function markPuzzleSolved(id: string): string[] {
  const solved = loadSolvedPuzzles();
  if (!solved.includes(id)) {
    solved.push(id);
    try {
      localStorage.setItem(SOLVED_KEY, JSON.stringify(solved));
    } catch (e) {
      /* storage unavailable */
    }
  }
  return solved;
}

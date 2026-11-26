// Curated mate-in-one puzzles. Indexing matches the engine's boardState:
// r = 0 is the 8th rank (Black's home row), r = 7 the 1st rank (White's).
// Loaded via window.wizardChess.setupCustomScenario(pieces, turn) — no engine
// changes needed; the engine's own checkmate detection does the judging.

export interface PuzzlePiece {
  type: string;
  color: 'w' | 'b';
  r: number;
  c: number;
}

export interface PuzzleScenario {
  id: string;
  playerColor: 'w' | 'b';
  pieces: PuzzlePiece[];
}

export const MATE_IN_ONE_PUZZLES: PuzzleScenario[] = [
  {
    id: 'pawn-backrank-white',
    playerColor: 'w',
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
    pieces: [
      { type: 'rook', color: 'w', r: 7, c: 3 },
      { type: 'king', color: 'w', r: 7, c: 7 },
      { type: 'pawn', color: 'w', r: 6, c: 6 },
      { type: 'pawn', color: 'w', r: 6, c: 7 },
      { type: 'king', color: 'b', r: 0, c: 0 },
      { type: 'queen', color: 'b', r: 5, c: 3 }
    ]
  }
];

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

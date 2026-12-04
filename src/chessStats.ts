// Per-difficulty Elo rating and W/L/D statistics for the single-player mode.
// Persisted in localStorage; every storage failure degrades to in-memory only.

export interface StatsBucket {
  games: number;
  wins: number;
  losses: number;
  draws: number;
  rating: number;
}

export interface ChessStats {
  /** One bucket per AI difficulty id ('novice' ... 'legend'). */
  buckets: Record<string, StatsBucket>;
  /** Positive: consecutive wins; negative: consecutive losses; 0: fresh. */
  currentStreak: number;
  bestStreak: number;
}

const STORAGE_KEY = 'wizard_chess_stats_v1';
export const START_RATING = 1200;
const K_FACTOR = 32;
const MIN_RATING = 100;
const MAX_RATING = 3000;

// Nominal strength of each AI level (mirrors the ladder shown in the UI).
const OPPONENT_RATING: Record<string, number> = {
  novice: 600,
  beginner: 1000,
  intermediate: 1400,
  advanced: 1800,
  master: 2200,
  legend: 2600
};

export function getOpponentRating(difficulty: string): number {
  return OPPONENT_RATING[difficulty] || 1200;
}

function intOr(v: unknown, fallback: number, min: number, max: number): number {
  const n = typeof v === 'number' && Number.isFinite(v) ? Math.round(v) : fallback;
  return Math.min(max, Math.max(min, n));
}

/** Defensive parse: corrupt or partially corrupt storage never breaks the UI. */
function sanitize(raw: unknown): ChessStats {
  const out: ChessStats = {
    buckets: {},
    currentStreak: 0,
    bestStreak: 0
  };
  const src = (raw || {}) as Record<string, unknown>;
  const buckets = (src.buckets || {}) as Record<string, unknown>;
  for (const key of Object.keys(OPPONENT_RATING)) {
    const b = buckets[key] as Record<string, unknown> | undefined;
    if (!b) continue;
    out.buckets[key] = {
      games: intOr(b.games, 0, 0, 1000000),
      wins: intOr(b.wins, 0, 0, 1000000),
      losses: intOr(b.losses, 0, 0, 1000000),
      draws: intOr(b.draws, 0, 0, 1000000),
      rating: intOr(b.rating, START_RATING, MIN_RATING, MAX_RATING)
    };
  }
  out.currentStreak = intOr(src.currentStreak, 0, -100000, 100000);
  out.bestStreak = intOr(src.bestStreak, 0, 0, 100000);
  return out;
}

// When localStorage is unavailable (private mode, quota, blocked) the session
// still accumulates stats here instead of silently resetting after every game.
let memoryStats: ChessStats | null = null;

export function loadStats(): ChessStats {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return sanitize(JSON.parse(raw));
    if (memoryStats) return sanitize(JSON.parse(JSON.stringify(memoryStats)));
  } catch (e) {
    /* storage unavailable or corrupt: use the in-memory copy if there is one */
    if (memoryStats) return sanitize(JSON.parse(JSON.stringify(memoryStats)));
  }
  return { buckets: {}, currentStreak: 0, bestStreak: 0 };
}

function persist(stats: ChessStats): void {
  memoryStats = JSON.parse(JSON.stringify(stats));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
  } catch (e) {
    /* storage unavailable: the in-memory copy above keeps the session consistent */
  }
}

/**
 * Elo update (K=32) for one finished game against the given AI level.
 * Returns a fresh stats object (safe to hand to React setState).
 */
export function recordGameResult(
  result: 'win' | 'loss' | 'draw',
  difficulty: string
): ChessStats {
  const currentStats = loadStats();
  const prev = currentStats.buckets[difficulty] || {
    games: 0,
    wins: 0,
    losses: 0,
    draws: 0,
    rating: START_RATING
  };
  const score = result === 'win' ? 1 : result === 'draw' ? 0.5 : 0;
  const expected = 1 / (1 + Math.pow(10, (getOpponentRating(difficulty) - prev.rating) / 400));
  const bucket: StatsBucket = {
    games: prev.games + 1,
    wins: prev.wins + (result === 'win' ? 1 : 0),
    losses: prev.losses + (result === 'loss' ? 1 : 0),
    draws: prev.draws + (result === 'draw' ? 1 : 0),
    rating: Math.round(Math.min(MAX_RATING, Math.max(MIN_RATING, prev.rating + K_FACTOR * (score - expected))))
  };
  currentStats.buckets[difficulty] = bucket;
  if (result === 'win') {
    currentStats.currentStreak = currentStats.currentStreak >= 0 ? currentStats.currentStreak + 1 : 1;
    currentStats.bestStreak = Math.max(currentStats.bestStreak, currentStats.currentStreak);
  } else if (result === 'loss') {
    currentStats.currentStreak = currentStats.currentStreak <= 0 ? currentStats.currentStreak - 1 : -1;
  } else {
    currentStats.bestStreak = Math.max(currentStats.bestStreak, currentStats.currentStreak);
  }
  persist(currentStats);
  return currentStats;
}

export function resetStats(): void {
  memoryStats = null;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    /* storage unavailable */
  }
}

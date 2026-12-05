/**
 * Chess clock state machine. Pure module: no DOM, no audio - testable with `node --test`.
 * The engine owns one clock object and calls stepClock() every frame; the returned
 * events tell it what to play/announce.
 */

export function createClock(initialSeconds = 600) {
  return {
    white: initialSeconds,
    black: initialSeconds,
    running: false,
    flagFallen: false,
    lastTickW: -1,
    lastTickB: -1,
  };
}

export function resetClock(clock, initialSeconds) {
  clock.white = initialSeconds;
  clock.black = initialSeconds;
  clock.running = false;
  clock.flagFallen = false;
  clock.lastTickW = -1;
  clock.lastTickB = -1;
}

/** Adds the Fischer/Bronstein increment to the side that just moved. */
export function addIncrement(clock, color, seconds) {
  if (color === 'w') clock.white += seconds;
  else clock.black += seconds;
}

/**
 * Advances the side to move's clock by dt seconds.
 * @param {object} clock
 * @param {'w'|'b'} turn side to move
 * @param {number} dt seconds elapsed
 * @returns {{tick: null | {whole: number, urgent: boolean}, flagWinner: null | 'w' | 'b'}}
 *   `tick`: a whole-second countdown beep is due (last 10 s, urgent in the last 5 s);
 *   `flagWinner`: the side to move ran out of time, the other colour wins (reported once).
 */
export function stepClock(clock, turn, dt) {
  const out = { tick: null, flagWinner: null };
  const isWhite = turn === 'w';
  const key = isWhite ? 'white' : 'black';
  const lastKey = isWhite ? 'lastTickW' : 'lastTickB';
  clock[key] = Math.max(0, clock[key] - dt);
  const whole = Math.floor(clock[key]);
  if (whole <= 10 && whole !== clock[lastKey] && whole > 0) {
    clock[lastKey] = whole;
    out.tick = { whole, urgent: whole <= 5 };
  }
  if (clock[key] <= 0 && !clock.flagFallen) {
    clock.flagFallen = true;
    out.flagWinner = isWhite ? 'b' : 'w';
  }
  return out;
}

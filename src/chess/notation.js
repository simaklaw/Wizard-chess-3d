/**
 * Chess notation parser (PGN / SAN / UCI) for Wizard Chess 3D.
 *
 * Rewritten on top of the pure rules core (src/chess/rules.js): the old
 * engine copy simulated moves on a hand-rolled "virtual board"; now every
 * token is matched against `legalMoves()` from the core, so castling rights,
 * en passant and promotions are exactly as legal as in the real game.
 *
 * Output stays in the engine's move format (full-word piece types, row/col
 * pairs) so `loadNotationScript` needs no adaptation.
 *
 * Pure module: no DOM, no Three.js — testable with `node --test`.
 */

import { createInitialState, fenToState, makeMove, legalMoves, isKingInCheck } from './rules.js';

const CORE_TO_ENGINE_TYPE = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' };
const PROMO_TO_ENGINE = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };

const RESULT_PATTERN = /^(1-0|0-1|1\/2-1\/2|\*)$/;
const CASTLING_PATTERN = /^(O-O-O|0-0-0|O-O|0-0)[+#!?]*$/i;
const UCI_PATTERN = /^([a-h])([1-8])[-x]?([a-h])([1-8])(?:=?([qrbnQRBN]))?$/;

/** Removes balanced (possibly nested) parenthesised variations.
 * If a variation is malformed, stop at its opening/closing delimiter rather
 * than accidentally joining later text into the main line.
 */
function stripVariations(text) {
  let depth = 0;
  let out = '';
  let outerVariationOutputLength = -1;
  for (const ch of text) {
    if (ch === '(') {
      if (depth === 0) outerVariationOutputLength = out.length;
      depth++;
    } else if (ch === ')') {
      if (depth === 0) break;
      depth--;
      if (depth === 0) outerVariationOutputLength = -1;
    } else if (depth === 0) {
      out += ch;
    }
  }
  return depth > 0 ? out.slice(0, outerVariationOutputLength) : out;
}

/** Strips PGN headers, comments, NAGs, variations and move numbers. */
function tokenizeNotation(notationText) {
  const cleaned = String(notationText || '')
    // PGN escape lines begin with '%' in column 1 and are ignored by readers.
    .replace(/^%[^\r\n]*(?:\r?\n|$)/gm, ' ')
    .replace(/^[ \t]*\[[A-Za-z][A-Za-z0-9_]*[ \t]+"(?:[^"\\]|\\.)*"\][ \t]*$/gm, ' ')
    .replace(/\{[^}]*\}/g, ' ')
    .replace(/;[^\n]*/g, ' ')
    .replace(/\$\d+/g, ' ');

  const tokens = stripVariations(cleaned)
    .split(/\s+/)
    .map((t) => t.replace(/^\d+\.+/g, '').trim())
    .filter((t) => t && !/^\d+\.?$/.test(t) && !/^(?:!{1,2}|\?{1,2}|!\?|\?!)$/.test(t));

  // A PGN result terminates this game. Do not parse a following game's moves
  // as if they continued the current position.
  const resultIndex = tokens.findIndex((token) => RESULT_PATTERN.test(token));
  return resultIndex === -1 ? tokens : tokens.slice(0, resultIndex);
}

function findCastlingMove(moves, rawTok) {
  if (!CASTLING_PATTERN.test(rawTok)) return null;
  const side = /O-O-O|0-0-0/i.test(rawTok) ? 'q' : 'k';
  return moves.find((m) => m.castle === side) || null;
}

/** Coordinate / UCI notation (e.g. e2e4, e2-e4, e4xd5, g1f3, e7e8q). */
function findUciMove(moves, rawTok, variant = 'standard') {
  const uci = rawTok.match(UCI_PATTERN);
  if (!uci) return null;
  const fromC = uci[1].charCodeAt(0) - 97;
  const fromR = 8 - parseInt(uci[2], 10);
  const toC = uci[3].charCodeAt(0) - 97;
  const toR = 8 - parseInt(uci[4], 10);
  const promo = uci[5] ? uci[5].toLowerCase() : null;

  // UCI_Chess960 encodes castling as the king moving to the castling rook's
  // starting square (for example f1h1), not to the king's final square.
  // Standard UCI keeps its usual king-destination encoding (e1g1).
  if (variant === 'chess960' && !promo && uci[0][2] !== 'x') {
    const castle = moves.find((m) =>
      m.castle &&
      m.from.r === fromR && m.from.c === fromC &&
      m.from.r === toR && m.castleRookFrom === toC
    );
    if (castle) return castle;
  }

  return (
    moves.find((m) =>
      m.from.r === fromR && m.from.c === fromC &&
      m.to.r === toR && m.to.c === toC &&
      (m.promotion || null) === promo &&
      // The optional x in this coordinate dialect is an explicit capture claim.
      // Plain UCI (without a separator) remains valid for captures and quiet moves.
      (uci[0][2] !== 'x' || Boolean(m.capture || m.isEnPassant))
    ) || null
  );
}

/**
 * Standard Algebraic Notation (e4, exd5, Nf3, Nbd7, R1e2, Qh4e1, e8=Q).
 * Verifies piece type, destination, capture flag and file/rank disambiguation
 * against the actual legal moves of the simulated position.
 */
function findSanMove(state, moves, rawTok) {
  let rest = rawTok.replace(/[+#!?]+$/g, '');
  if (!rest) return null;

  let promotion = null;
  const promoEq = rest.match(/=([QRBNqrbn])$/);
  if (promoEq) {
    promotion = promoEq[1].toLowerCase();
    rest = rest.slice(0, -2);
  }

  let pieceType = 'p';
  if (/^[NBRQK]/.test(rest)) {
    pieceType = { N: 'n', B: 'b', R: 'r', Q: 'q', K: 'k' }[rest[0]];
    rest = rest.slice(1);
  } else if (/^P/.test(rest)) {
    rest = rest.slice(1);
  }

  const destMatch = rest.match(/([a-h])([1-8])$/);
  if (!destMatch) return null;
  const toC = destMatch[1].charCodeAt(0) - 97;
  const toR = 8 - parseInt(destMatch[2], 10);
  const rawPrefix = rest.slice(0, rest.length - 2);
  const captureMarkers = (rawPrefix.match(/x/g) || []).length;
  if (captureMarkers > 1 || (captureMarkers === 1 && !rawPrefix.endsWith('x'))) return null;
  const requiresCapture = captureMarkers === 1;
  const prefix = requiresCapture ? rawPrefix.slice(0, -1) : rawPrefix;

  // Enforce SAN grammar instead of silently accepting repeated or reordered
  // disambiguation characters. Pawns use a source file only on captures;
  // pieces may use file, rank, or file+rank (in that order).
  if (pieceType === 'p') {
    if (requiresCapture ? !/^[a-h]$/.test(prefix) : prefix !== '') return null;
  } else if (!/^(?:[a-h][1-8]?|[1-8])?$/.test(prefix)) {
    return null;
  }

  let disambigC = null;
  let disambigR = null;
  if (prefix.length) {
    if (/[a-h]/.test(prefix[0])) disambigC = prefix.charCodeAt(0) - 97;
    if (/[1-8]/.test(prefix[prefix.length - 1])) {
      disambigR = 8 - parseInt(prefix[prefix.length - 1], 10);
    }
  }

  const candidates = [];
  for (const m of moves) {
    if (m.to.r !== toR || m.to.c !== toC) continue;
    // SAN promotion must explicitly name the promoted piece (e.g. e8=Q).
    if (m.promotion && (!promotion || m.promotion !== promotion)) continue;
    if (!m.promotion && promotion) continue;
    // SAN's capture marker is mandatory exactly when the legal move captures.
    if (requiresCapture !== Boolean(m.capture || m.isEnPassant)) continue;
    if (disambigC !== null && m.from.c !== disambigC) continue;
    if (disambigR !== null && m.from.r !== disambigR) continue;
    const mover = state.board[m.from.r][m.from.c];
    if (!mover || mover.type !== pieceType) continue;
    candidates.push(m);
  }
  // SAN must identify one legal move. Never silently choose the first of
  // several same-piece moves to the same destination.
  return candidates.length === 1 ? candidates[0] : null;
}

/**
 * Parses PGN/SAN/UCI notation into engine-format moves.
 * Parsing stops at the first token that is not a legal move in the
 * simulated position (same behaviour as the old engine parser).
 *
 * @param {string} notationText
 * @param {{fen?: string}} [options] - optional custom starting position
 * @returns {Array<object>} moves: { index, ply, moveNumber, color, san,
 *   fromR, fromC, toR, toC, pieceType, capture, promotion }
 */
/** Reads PGN tag pairs from the header only, preserving explicit caller override. */
export function startingFenFromPgn(notationText, options = {}) {
  if (options.fen) return options.fen;

  const headerTags = [];
  let headerStarted = false;
  for (const line of String(notationText || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (headerStarted) break;
      continue;
    }
    // PGN escape lines are ignored and do not end the tag section.
    if (/^%/.test(line)) continue;

    const tag = line.match(/^[ \t]*\[([A-Za-z][A-Za-z0-9_]*)[ \t]+"((?:[^"\\]|\\.)*)"\][ \t]*$/);
    if (!tag) {
      if (trimmed.startsWith('[')) throw new Error('Invalid PGN: malformed tag pair');
      break;
    }
    headerStarted = true;
    headerTags.push({ name: tag[1], value: tag[2].replace(/\\(["\\])/g, '$1') });
  }

  const setupTags = headerTags.filter((tag) => tag.name === 'SetUp');
  const fenTags = headerTags.filter((tag) => tag.name === 'FEN');
  if (setupTags.length > 1 || fenTags.length > 1) {
    throw new Error('Invalid PGN: duplicate SetUp or FEN tag');
  }
  const setup = setupTags[0]?.value ?? null;
  const fen = fenTags[0]?.value ?? null;
  if (setup === '1') {
    if (!fen) throw new Error('Invalid PGN: SetUp "1" requires a FEN tag');
    return fen;
  }
  if (fen) throw new Error('Invalid PGN: FEN tag requires SetUp "1"');
  if (setup !== null && setup !== '0') {
    throw new Error('Invalid PGN: unsupported SetUp value "' + setup + '"');
  }
  return null;
}



/** Returns the PGN Variant tag when it appears in the header. */
export function variantFromPgn(notationText) {
  const variants = [];
  let headerStarted = false;
  for (const line of String(notationText || '').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (headerStarted) break;
      continue;
    }
    if (/^%/.test(line)) continue;
    const tag = trimmed.match(/^\[([A-Za-z][A-Za-z0-9_]*)[ \t]+"((?:[^"\\]|\\.)*)"\][ \t]*$/);
    if (!tag) {
      if (trimmed.startsWith('[')) throw new Error('Invalid PGN: malformed tag pair');
      break;
    }
    headerStarted = true;
    if (tag[1].toLowerCase() === 'variant') {
      variants.push(tag[2].replace(/\\(["\\])/g, '$1'));
    }
  }

  if (variants.length > 1) {
    throw new Error('Invalid PGN: duplicate Variant tag');
  }
  if (variants.length === 0) return null;

  const name = variants[0];
  const variant = name.toLowerCase();
  if (variant === 'chess960') return 'chess960';
  if (variant === 'standard') return 'standard';
  throw new Error('Unsupported PGN variant: ' + name);
}

/** Resolves the rules variant for a newly imported PGN (PGN defaults to Standard). */
export function variantForPgnImport(notationText, options = {}) {
  const declaredVariant = options.variant || variantFromPgn(notationText);
  return String(declaredVariant || 'standard').toLowerCase() === 'chess960' ? 'chess960' : 'standard';
}

export function parseNotationToMoves(notationText, options = {}) {
  // Always parse the PGN header first so unsupported Variant tags are still rejected.
  const declaredVariant = variantFromPgn(notationText);
  const variant = declaredVariant || (
    String(options.variant || 'standard').toLowerCase() === 'chess960' ? 'chess960' : 'standard'
  );
  const startingFen = startingFenFromPgn(notationText, options);
  if (variant === 'chess960' && !startingFen) {
    throw new Error('Chess960 PGN requires a SetUp "1" tag and FEN header');
  }
  const tokens = tokenizeNotation(notationText);
  let state = startingFen ? fenToState(startingFen) : createInitialState();

  const parsedMoves = [];
  for (const rawTok of tokens) {
    const moves = legalMoves(state);
    const matched =
      findCastlingMove(moves, rawTok) ||
      findUciMove(moves, rawTok, variant) ||
      findSanMove(state, moves, rawTok);

    if (!matched) {
      console.warn('Could not parse notation token:', rawTok);
      break;
    }

    const nextState = makeMove(state, matched);
    // A supplied SAN check/mate suffix is a claim about the resulting position.
    // Validate it before recording the move so an invalid token is not retained.
    const checkSuffixes = rawTok.match(/[+#]/g) || [];
    if (checkSuffixes.length > 1) {
      console.warn('Invalid repeated check suffix:', rawTok);
      break;
    }
    if (checkSuffixes.length === 1) {
      const givesCheck = isKingInCheck(nextState, nextState.turn);
      const isMate = givesCheck && legalMoves(nextState).length === 0;
      const suffix = checkSuffixes[0];
      if ((suffix === '+' && (!givesCheck || isMate)) || (suffix === '#' && !isMate)) {
        console.warn('Incorrect SAN check/mate suffix:', rawTok);
        break;
      }
    }

    const movingPiece = state.board[matched.from.r][matched.from.c];
    parsedMoves.push({
      index: parsedMoves.length,
      ply: parsedMoves.length + 1,
      moveNumber: state.fullmove,
      color: state.turn,
      san: rawTok,
      fromR: matched.from.r,
      fromC: matched.from.c,
      toR: matched.to.r,
      toC: matched.to.c,
      pieceType: CORE_TO_ENGINE_TYPE[movingPiece.type] || movingPiece.type,
      capture: Boolean(matched.capture || matched.isEnPassant),
      promotion: matched.promotion ? PROMO_TO_ENGINE[matched.promotion] : 'queen',
      castle: matched.castle || null,
      castleRookFrom: matched.castle ? matched.castleRookFrom : null,
      castleRookTo: matched.castle ? matched.castleRookTo : null
    });

    state = nextState;
  }

  return parsedMoves;
}

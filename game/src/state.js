// Game state: the loom of letter tiles, the word chain, the combo, the clock.
// Pure logic, no DOM: render.js paints this, input.js feeds it, shots.js drives it.
import { isKnownWord, wordsStartingWith } from './words.js';

/** How many letter tiles sit on the loom at once. */
export const TILE_COUNT = 12;
/** Seconds on the clock when a round starts. */
export const ROUND_SECONDS = 90;
/** Seconds added for every accepted word (capped by TIME_CAP). */
export const TIME_BONUS = 3;
export const TIME_CAP = 99;
/** Words accepted before the level rises. */
export const WORDS_PER_LEVEL = 5;
/** A level adds this much to the clock's drain rate. */
export const DRAIN_PER_LEVEL = 0.12;

/**
 * Letter bag, weighted the way English uses letters (vowels and common
 * consonants appear often, rare letters rarely), so the loom usually deals
 * playable tiles.
 */
const LETTER_BAG =
  'AAAAAAAAABBCCDDDDEEEEEEEEEEEEFFGGGHHIIIIIIIIIJKLLLLMMNNNNNNOOOOOOOOPPQRRRRRRSSSSTTTTTTUUUUVVWWXYYZ';

/** A tiny deterministic generator so a seed always deals the same loom. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function drawLetter(random) {
  return LETTER_BAG[Math.floor(random() * LETTER_BAG.length)];
}

/** One tile on the loom. A wild tile shows ★ and can stand for any letter. */
function makeTile(letter, wild) {
  return { letter, wild, used: false, shown: wild ? '★' : letter };
}

/** The letter the next word must start with, or null before the first word. */
export function requiredLetter(game) {
  if (game.words.length === 0) return null;
  const last = game.words[game.words.length - 1].word;
  return last[last.length - 1];
}

/** The word the player is building right now. */
export function currentWord(game) {
  return game.current.map((tile) => tile.shown).join('');
}

function dealLoom(game) {
  game.tiles = [];
  for (let index = 0; index < TILE_COUNT; index += 1) {
    const wild = game.level >= 2 && game.random() < 0.12;
    game.tiles.push(makeTile(wild ? '' : drawLetter(game.random), wild));
  }
  ensureRequiredTile(game);
}

/**
 * After a deal or a refill, make sure the loom holds at least one tile with
 * the letter the chain needs, so a round can never strand the player.
 */
function ensureRequiredTile(game) {
  const needed = requiredLetter(game);
  if (needed === null) return;
  const upper = needed.toUpperCase();
  const hasIt = game.tiles.some(
    (tile) => !tile.used && (tile.wild || tile.letter === upper),
  );
  if (hasIt) return;
  const free = game.tiles.filter((tile) => !tile.used);
  if (free.length === 0) return;
  const pick = free[Math.floor(game.random() * free.length)];
  pick.letter = upper;
  pick.wild = false;
  pick.shown = upper;
}

/**
 * Can the loom, as it stands, spell `word`? A wild tile covers any letter
 * the loom is short of.
 */
function canBuildFromTiles(tiles, word) {
  const pool = new Map();
  let wilds = 0;
  for (const tile of tiles) {
    if (tile.used) continue;
    if (tile.wild) wilds += 1;
    else pool.set(tile.letter, (pool.get(tile.letter) ?? 0) + 1);
  }
  for (const letter of word.toUpperCase()) {
    const have = pool.get(letter) ?? 0;
    if (have > 0) pool.set(letter, have - 1);
    else if (wilds > 0) wilds -= 1;
    else return false;
  }
  return true;
}

/**
 * After a refill, make sure at least one word that keeps the chain going can
 * actually be spelled from the loom; otherwise re-deal the free tiles and try
 * again, so a round never strands the player with an unplayable loom.
 */
function ensurePlayable(game) {
  const needed = requiredLetter(game);
  if (needed === null) return;
  const candidates = wordsStartingWith(needed);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const playable = candidates.some(
      (word) => word.length >= 3 && canBuildFromTiles(game.tiles, word),
    );
    if (playable) return;
    for (const tile of game.tiles) {
      if (tile.used) continue;
      const wild = game.level >= 2 && game.random() < 0.12;
      tile.wild = wild;
      tile.letter = wild ? '' : drawLetter(game.random);
      tile.shown = wild ? '★' : tile.letter;
    }
    ensureRequiredTile(game);
  }
}

/** A fresh game, on the title screen, waiting for the player to start. */
export function createGame(seed) {
  const game = {
    seed,
    random: createRandom(seed),
    tiles: [],
    current: [],
    words: [],
    score: 0,
    combo: 0,
    level: 1,
    accepted: 0,
    timeLeft: ROUND_SECONDS,
    status: 'title',
    message: '',
    messageKind: 'hint',
    wildArmed: -1,
    best: 0,
    version: 0,
  };
  dealLoom(game);
  return game;
}

/** Start (or restart) a round: fresh loom, fresh clock, chain cleared. */
export function startRound(game) {
  game.words = [];
  game.current = [];
  game.score = 0;
  game.combo = 0;
  game.level = 1;
  game.accepted = 0;
  game.timeLeft = ROUND_SECONDS;
  game.status = 'play';
  game.message = 'Build a word from the loom — any 3+ letter word to start.';
  game.messageKind = 'hint';
  game.wildArmed = -1;
  dealLoom(game);
  game.version += 1;
}

/** Put a tile's letter onto the word being built. Returns false if it cannot be used. */
export function pickTile(game, index) {
  const tile = game.tiles[index];
  if (!tile || tile.used || game.status !== 'play') return false;
  if (tile.wild) {
    // A wild tile waits for the player to type the letter it should become.
    game.wildArmed = index;
    game.message = 'Wild tile armed — type any letter for it.';
    game.messageKind = 'hint';
    game.version += 1;
    return true;
  }
  tile.used = true;
  game.current.push(tile);
  game.version += 1;
  return true;
}

/**
 * Type a letter: use a free tile with that letter, a wild tile (armed or not)
 * when no such tile is free, and nothing when the loom has neither.
 */
export function typeLetter(game, letter) {
  if (game.status !== 'play') return false;
  const upper = letter.toUpperCase();
  if (game.wildArmed >= 0) {
    const tile = game.tiles[game.wildArmed];
    if (tile && !tile.used && tile.wild) {
      tile.used = true;
      tile.shown = upper;
      game.current.push(tile);
      game.wildArmed = -1;
      game.version += 1;
      return true;
    }
    game.wildArmed = -1;
  }
  const free = game.tiles.find((tile) => !tile.used && !tile.wild && tile.letter === upper);
  if (free) {
    free.used = true;
    game.current.push(free);
    game.version += 1;
    return true;
  }
  const wild = game.tiles.find((tile) => !tile.used && tile.wild);
  if (wild) {
    wild.used = true;
    wild.shown = upper;
    game.current.push(wild);
    game.version += 1;
    return true;
  }
  return false;
}

/** Take the last letter off the word being built and free its tile. */
export function backspace(game) {
  const tile = game.current.pop();
  if (!tile) return false;
  tile.used = false;
  if (tile.wild) tile.shown = '★';
  if (game.wildArmed >= 0 && game.tiles[game.wildArmed] === tile) game.wildArmed = -1;
  game.version += 1;
  return true;
}

/** Clear the word being built and free all its tiles. */
export function clearCurrent(game) {
  if (game.current.length === 0) return false;
  while (game.current.length > 0) backspace(game);
  return true;
}

/**
 * Submit the word being built. An accepted word scores, grows the combo,
 * adds clock time and refills the loom; a refused word breaks the combo and
 * says plainly why. Returns the result for the feedback line.
 */
export function submitWord(game) {
  if (game.status !== 'play') return { ok: false, reason: 'not-playing' };
  const word = currentWord(game).toLowerCase();
  const fail = (reason) => {
    game.combo = 0;
    game.message = reason;
    game.messageKind = 'bad';
    clearCurrent(game);
    game.version += 1;
    return { ok: false, reason };
  };
  if (word.length < 3) return fail('Too short — a word needs at least 3 letters.');
  const needed = requiredLetter(game);
  if (needed !== null && word[0] !== needed) {
    return fail(`Chain broken — the next word must start with “${needed.toUpperCase()}”.`);
  }
  if (!isKnownWord(word)) return fail(`“${word.toUpperCase()}” is not in the loom's word list.`);
  const multiplier = game.combo + 1;
  const points = word.length * word.length * 10 * multiplier;
  game.score += points;
  game.combo += 1;
  game.accepted += 1;
  game.level = 1 + Math.floor(game.accepted / WORDS_PER_LEVEL);
  game.timeLeft = Math.min(TIME_CAP, game.timeLeft + TIME_BONUS);
  game.words.push({ word, points, multiplier });
  game.message =
    game.combo > 1
      ? `“${word.toUpperCase()}” +${points} — chain ×${multiplier}!`
      : `“${word.toUpperCase()}” +${points}.`;
  game.messageKind = 'good';
  // Used tiles leave the loom; fresh ones take their place.
  game.tiles = game.tiles.filter((tile) => !tile.used);
  game.current = [];
  while (game.tiles.length < TILE_COUNT) {
    const wild = game.level >= 2 && game.random() < 0.12;
    game.tiles.push(makeTile(wild ? '' : drawLetter(game.random), wild));
  }
  ensureRequiredTile(game);
  ensurePlayable(game);
  game.version += 1;
  return { ok: true, word, points, multiplier };
}

/** Advance the clock; the round ends when it runs out. */
export function tick(game, seconds) {
  if (game.status !== 'play') return;
  game.timeLeft -= seconds * (1 + (game.level - 1) * DRAIN_PER_LEVEL);
  if (game.timeLeft <= 0) {
    game.timeLeft = 0;
    game.status = 'over';
    if (game.score > game.best) game.best = game.score;
    game.version += 1;
  }
}

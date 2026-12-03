// The screenshot scenes behind ?shot=start|play|end. Each one plays the real
// rules forward from a fresh game with a fixed seed, steered by a simple
// autopilot (take the first word the loom can spell that keeps the chain
// going), so every frame is what a short game really looks like and the same
// seed always gives the same frame.
import { requiredLetter, startRound, submitWord, tick, typeLetter } from './state.js';
import { wordsStartingWith, WORDS } from './words.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Words the autopilot plays in the play scene before pausing mid-word. */
const PLAY_WORDS = 4;
/** Words the autopilot plays in the end scene before the clock runs out. */
const END_WORDS = 8;
/** Letters of the next word the play scene leaves half-typed. */
const PLAY_PARTIAL = 3;
/** Clock reading the play scene shows, so the frame is tidy. */
const PLAY_CLOCK = 47;

/**
 * Can the loom, as it stands, spell `word`? A wild tile covers any letter
 * the loom is short of.
 */
function canBuild(game, word) {
  const pool = new Map();
  let wilds = 0;
  for (const tile of game.tiles) {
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
 * The first word the loom can spell that keeps the chain going: longer words
 * first, so the autopilot plays interesting words rather than the shortest.
 */
function nextWord(game) {
  const needed = requiredLetter(game);
  const candidates = needed === null ? WORDS : wordsStartingWith(needed);
  let fallback = null;
  for (const word of candidates) {
    if (word.length < 3 || !canBuild(game, word)) continue;
    if (word.length >= 4) return word;
    if (fallback === null) fallback = word;
  }
  return fallback;
}

/** Play one autopilot word through the real typing and submit path. */
function playWord(game) {
  const word = nextWord(game);
  if (word === null) return false;
  for (const letter of word) {
    if (!typeLetter(game, letter)) return false;
  }
  const result = submitWord(game);
  return result.ok;
}

/** Type the first letters of the next word and leave it half-built. */
function leavePartialWord(game) {
  const word = nextWord(game);
  if (word === null) return;
  for (const letter of word.slice(0, PLAY_PARTIAL)) typeLetter(game, letter);
}

/**
 * Set `game` to the named scene (start, play or end; any other name is start)
 * and return the screen to draw over it.
 */
export function stageShot(name, game) {
  if (name !== 'play' && name !== 'end') {
    return { screen: SCREEN_TITLE };
  }
  startRound(game);
  const target = name === 'end' ? END_WORDS : PLAY_WORDS;
  for (let index = 0; index < target; index += 1) {
    if (!playWord(game)) break;
  }
  if (name === 'play') {
    leavePartialWord(game);
    game.timeLeft = PLAY_CLOCK;
    return { screen: SCREEN_PLAY };
  }
  game.timeLeft = 0;
  tick(game, 1);
  return { screen: SCREEN_OVER };
}

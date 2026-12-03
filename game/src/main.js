// Boot and the one loop: input feeds the state, the clock advances in fixed
// steps, and the renderer paints what is there. The game moves between three
// screens: title, play and game over.
//
// ?seed=N fixes the loom. ?shot=start|play|end (with &seed=N) stages that
// scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { createGame, startRound, submitWord, tick, typeLetter, backspace, clearCurrent, pickTile } from './state.js';
import { createInput } from './input.js';
import { createRenderer, draw, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;
/** Clock step, in seconds: the timer drains in smooth 1/60 s steps. */
const STEP = 1 / 60;
/** Best score, kept in this browser between visits. */
const BEST_KEY = 'word-loom-best';

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const game = createGame(seed);
const renderer = createRenderer(document);
const status = document.getElementById('status');

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

game.best = readBest();

function runShot(name) {
  const scene = stageShot(name, game);
  if (scene.screen === SCREEN_OVER && game.score > game.best) {
    game.best = game.score;
  }
  let painted = 0;
  function paint() {
    draw(renderer, game);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let lastVersion = -1;

  // Screen readers (and anyone watching the page's text) hear the screen
  // changes and each accepted or refused word.
  function announce(message) {
    status.textContent = message;
  }

  function beginRound() {
    startRound(game);
    announce('Playing. Ninety seconds on the clock. Build your first word.');
  }

  function finishRound() {
    if (game.score > game.best) {
      game.best = game.score;
      saveBest(game.best);
    }
    announce(
      `Time! You scored ${game.score} with ${game.words.length} words. Best ${game.best}.`,
    );
  }

  createInput(document, {
    onLetter: (letter) => {
      if (game.status === SCREEN_PLAY) typeLetter(game, letter);
    },
    onBackspace: () => {
      if (game.status === SCREEN_PLAY) backspace(game);
    },
    onSubmit: () => {
      if (game.status !== SCREEN_PLAY) return;
      const result = submitWord(game);
      if (result.ok) announce(result.word + ' accepted.');
      else announce(game.message);
    },
    onClear: () => {
      if (game.status === SCREEN_PLAY) clearCurrent(game);
    },
    onTile: (index) => {
      if (game.status === SCREEN_PLAY) pickTile(game, index);
    },
    onConfirm: () => {
      if (game.status === SCREEN_TITLE || game.status === SCREEN_OVER) beginRound();
    },
  });

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (game.status === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        tick(game, STEP);
        accumulator -= STEP;
        if (game.status !== SCREEN_PLAY) {
          accumulator = 0;
          finishRound();
          break;
        }
      }
    } else {
      accumulator = 0;
    }
    // The clock moves every frame, so repaint whenever anything changed.
    if (game.version !== lastVersion || game.status === SCREEN_PLAY) {
      lastVersion = game.version;
      draw(renderer, game);
    }
  }

  // Leaving the tab stops the clock rather than letting it run out unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.status === SCREEN_PLAY) {
      accumulator = 0;
      last = performance.now();
    }
  });

  announce('Word Loom. Press Space or click Start weaving to play.');
  draw(renderer, game);
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();

// Rendering: paints the game state into the page's DOM. No game logic lives
// here — it only reads the state and updates text, classes and tiles.
import { ROUND_SECONDS, currentWord, requiredLetter } from './state.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

/** Grab every element the renderer updates, once, by id. */
export function createRenderer(documentRef) {
  const byId = (id) => documentRef.getElementById(id);
  return {
    score: byId('score'),
    level: byId('level'),
    combo: byId('combo'),
    best: byId('best'),
    timerFill: byId('timer-fill'),
    timerText: byId('timer-text'),
    chainHint: byId('chain-hint'),
    loom: byId('loom'),
    current: byId('current'),
    feedback: byId('feedback'),
    history: byId('history'),
    titleScreen: byId('title-screen'),
    overScreen: byId('over-screen'),
    finalScore: byId('final-score'),
    finalWords: byId('final-words'),
    finalBestWord: byId('final-best-word'),
    finalBest: byId('final-best'),
  };
}

function paintTiles(renderer, game) {
  const loom = renderer.loom;
  loom.textContent = '';
  game.tiles.forEach((tile, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tile' + (tile.used ? ' used' : '') + (tile.wild ? ' wild' : '');
    if (index === game.wildArmed) button.classList.add('armed');
    button.textContent = tile.shown;
    button.dataset.index = String(index);
    button.setAttribute(
      'aria-label',
      tile.wild ? 'Wild tile, type any letter' : `Letter ${tile.letter}`,
    );
    button.disabled = tile.used || game.status !== 'play';
    loom.appendChild(button);
  });
}

function paintHistory(renderer, game) {
  const list = renderer.history;
  list.textContent = '';
  const shown = game.words.slice(-8);
  for (const entry of shown) {
    const item = document.createElement('li');
    const word = document.createElement('span');
    word.className = 'history-word';
    word.textContent = entry.word.toUpperCase();
    const points = document.createElement('span');
    points.className = 'history-points';
    points.textContent = `+${entry.points}${entry.multiplier > 1 ? ` ×${entry.multiplier}` : ''}`;
    item.append(word, points);
    list.appendChild(item);
  }
  if (game.words.length > 8) {
    const more = document.createElement('li');
    more.className = 'history-more';
    more.textContent = `… and ${game.words.length - 8} earlier word${game.words.length - 8 === 1 ? '' : 's'}`;
    list.prepend(more);
  }
}

/** Paint the whole game: stats, clock, loom, word in progress, feedback, history, screens. */
export function draw(renderer, game) {
  renderer.score.textContent = String(game.score);
  renderer.level.textContent = String(game.level);
  renderer.combo.textContent = `×${game.combo + 1}`;
  renderer.best.textContent = String(Math.max(game.best, game.score));
  renderer.timerText.textContent = `${Math.ceil(game.timeLeft)}s`;
  const fraction = Math.max(0, Math.min(1, game.timeLeft / ROUND_SECONDS));
  renderer.timerFill.style.width = `${fraction * 100}%`;
  renderer.timerFill.classList.toggle('low', game.timeLeft <= 15);

  const needed = requiredLetter(game);
  renderer.chainHint.textContent =
    game.status === 'play'
      ? needed === null
        ? 'First word: any word of 3+ letters from the loom.'
        : `Chain: your next word must start with “${needed.toUpperCase()}” — the last letter of “${game.words[game.words.length - 1].word.toUpperCase()}”.`
      : 'Weave words from the loom. Every word chains from the last one.';

  paintTiles(renderer, game);

  const word = currentWord(game);
  const current = renderer.current;
  current.textContent = '';
  if (word.length === 0) {
    const hint = document.createElement('span');
    hint.className = 'current-hint';
    hint.textContent = 'Click tiles or type letters…';
    current.appendChild(hint);
  } else {
    for (const letter of word) {
      const span = document.createElement('span');
      span.className = 'current-letter';
      span.textContent = letter;
      current.appendChild(span);
    }
  }

  renderer.feedback.textContent = game.message;
  renderer.feedback.className = `feedback ${game.messageKind}`;

  paintHistory(renderer, game);

  renderer.titleScreen.classList.toggle('hidden', game.status !== SCREEN_TITLE);
  renderer.overScreen.classList.toggle('hidden', game.status !== SCREEN_OVER);
  if (game.status === SCREEN_OVER) {
    renderer.finalScore.textContent = String(game.score);
    renderer.finalWords.textContent = String(game.words.length);
    const bestWord = game.words.reduce(
      (best, entry) => (entry.points > (best?.points ?? -1) ? entry : best),
      null,
    );
    renderer.finalBestWord.textContent = bestWord
      ? `“${bestWord.word.toUpperCase()}” +${bestWord.points}`
      : '—';
    renderer.finalBest.textContent = String(game.best);
  }
}

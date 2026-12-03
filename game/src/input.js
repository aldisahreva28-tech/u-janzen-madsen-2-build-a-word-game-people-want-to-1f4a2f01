// Input: keyboard and mouse, turned into game actions. The callbacks come
// from main.js, so this file knows nothing about scoring or screens.
export const ACTION_CONFIRM = 1;
export const ACTION_SUBMIT = 2;
export const ACTION_CLEAR = 4;

/**
 * Wire the page's keyboard and the loom's clicks.
 * `actions` gets: onLetter(letter), onBackspace(), onSubmit(), onClear(),
 * onTile(index), onConfirm() (start / play again).
 */
export function createInput(documentRef, actions) {
  const loom = documentRef.getElementById('loom');
  const submitButton = documentRef.getElementById('submit');
  const clearButton = documentRef.getElementById('clear');
  const startButton = documentRef.getElementById('start');
  const againButton = documentRef.getElementById('again');

  loom.addEventListener('click', (event) => {
    const target = event.target.closest('[data-index]');
    if (target) actions.onTile(Number(target.dataset.index));
  });
  submitButton.addEventListener('click', () => actions.onSubmit());
  clearButton.addEventListener('click', () => actions.onClear());
  startButton.addEventListener('click', () => actions.onConfirm());
  againButton.addEventListener('click', () => actions.onConfirm());

  documentRef.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const key = event.key;
    if (/^[a-zA-Z]$/.test(key)) {
      actions.onLetter(key);
      event.preventDefault();
    } else if (key === 'Backspace') {
      actions.onBackspace();
      event.preventDefault();
    } else if (key === 'Enter') {
      actions.onSubmit();
      event.preventDefault();
    } else if (key === 'Escape') {
      actions.onClear();
      event.preventDefault();
    } else if (key === ' ') {
      actions.onConfirm();
      event.preventDefault();
    }
  });
}

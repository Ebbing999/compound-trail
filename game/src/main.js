import { otherRoot, recipesForRoot, tidyGuess, TOTAL_GRAFTS } from './recipes.js';

const $ = (selector) => document.querySelector(selector);
const introScreen = $('#intro-screen');
const playScreen = $('#play-screen');
const resultScreen = $('#result-screen');
const summary = $('#run-summary');
const progressTrack = $('#progress-track');
const rootValue = $('#current-root');
const phaseLabel = $('#phase-label');
const candidateGrid = $('#candidate-grid');
const guessForm = $('#guess-form');
const guessInput = $('#word-guess');
const guessPrefix = $('#guess-prefix');
const feedback = $('#guess-feedback');
const keepArea = $('#keep-area');
const craftedWord = $('#crafted-word');
const rootChoiceGrid = $('#root-choice-grid');
const replantArea = $('#replant-area');
const trailList = $('#trail-list');
const trailCount = $('#trail-count');
const scoreLabel = $('#score-label');
const howtoDialog = $('#howto-dialog');

const HUBS = ['sun', 'star', 'book', 'fire', 'water', 'flower'];
const ROOT_GLYPHS = { sun: '✹', star: '✦', book: '▤', flower: '✿', water: '≈', fire: '♨', bed: '⌂', fish: '◉', rock: '◆' };

let seedRoot = 'sun';
let state = null;

function freshState(root) {
  return {
    root,
    step: 0,
    score: 0,
    phase: 'forge',
    options: [],
    selectedRecipe: null,
    attempts: 0,
    used: new Set(),
    trail: [],
    compostUsed: false,
    pendingRecipe: null,
  };
}

function shuffle(items) {
  const output = [...items];
  for (let index = output.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [output[index], output[swapIndex]] = [output[swapIndex], output[index]];
  }
  return output;
}

function available(root) {
  return recipesForRoot(root, state.used);
}

function dealOptions() {
  state.options = shuffle(available(state.root)).slice(0, 3);
  // Keep an onward branch in the deal when this root has one. The player still chooses it.
  const canBranch = recipe => recipesForRoot(otherRoot(recipe, state.root), new Set([...state.used, recipe[2]])).length > 0;
  if (!state.options.some(canBranch)) {
    const branch = shuffle(available(state.root)).find(canBranch);
    if (branch) state.options[state.options.length - 1] = branch;
  }
  state.selectedRecipe = null;
  state.attempts = 0;
  guessInput.value = '';
  feedback.textContent = '';
  feedback.classList.remove('is-error');
  guessForm.hidden = true;
}

function startGame(root = seedRoot) {
  state = freshState(root);
  dealOptions();
  introScreen.hidden = true;
  resultScreen.hidden = true;
  playScreen.hidden = false;
  summary.hidden = false;
  render();
}

function showIntro() {
  state = null;
  playScreen.hidden = true;
  resultScreen.hidden = true;
  introScreen.hidden = false;
  summary.hidden = true;
  $('#begin-button').focus();
}

function renderProgress() {
  progressTrack.replaceChildren();
  for (let index = 0; index < TOTAL_GRAFTS; index += 1) {
    const dot = document.createElement('span');
    dot.className = `progress-dot${index < state.trail.length ? ' is-grown' : ''}${index === state.trail.length && state.phase === 'forge' ? ' is-current' : ''}`;
    dot.setAttribute('aria-label', index < state.trail.length ? `Graft ${index + 1} complete` : `Graft ${index + 1} of ${TOTAL_GRAFTS}`);
    progressTrack.append(dot);
  }
}

function renderTrail() {
  trailList.replaceChildren();
  if (!state) return;
  state.trail.forEach((entry, index) => {
    const row = document.createElement('li');
    row.className = 'trail-entry';
    row.innerHTML = `<span class="trail-index">${String(index + 1).padStart(2, '0')}</span><span class="trail-word">${entry.word}</span><span class="trail-parts">${entry.left} <i>+</i> ${entry.right}</span><span class="trail-points">+${entry.points}</span>`;
    trailList.append(row);
  });
  if (state.trail.length === 0) {
    const note = document.createElement('li');
    note.className = 'trail-empty';
    note.textContent = 'Your first word is waiting…';
    trailList.append(note);
  }
  trailCount.textContent = `${state.trail.length} / ${TOTAL_GRAFTS}`;
}

function renderCandidates() {
  candidateGrid.replaceChildren();
  state.options.forEach((recipe, index) => {
    const partner = otherRoot(recipe, state.root);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `candidate-card${state.selectedRecipe === recipe ? ' is-picked' : ''}`;
    button.dataset.option = String(index + 1);
    button.setAttribute('aria-pressed', String(state.selectedRecipe === recipe));
    button.innerHTML = `<span class="candidate-number">0${index + 1}</span><span class="candidate-root">${partner}</span><span class="candidate-clue">${recipe[3]}</span><span class="candidate-arrow" aria-hidden="true">↗</span>`;
    button.addEventListener('click', () => selectRecipe(recipe));
    candidateGrid.append(button);
  });
  if (state.options.length === 0) {
    const empty = document.createElement('p');
    empty.className = 'empty-grafts';
    empty.textContent = 'This root has no fresh grafts. Compost it to find a new beginning.';
    candidateGrid.append(empty);
  }
}

function selectRecipe(recipe) {
  state.selectedRecipe = recipe;
  state.attempts = 0;
  guessForm.hidden = false;
  guessPrefix.textContent = `${recipe[0]}  +  ${recipe[1]}`;
  feedback.classList.remove('is-error');
  feedback.textContent = recipe[3];
  renderCandidates();
  guessInput.value = '';
  guessInput.focus();
}

function submitGuess(event) {
  event.preventDefault();
  if (!state || state.phase !== 'forge' || !state.selectedRecipe) return;
  const guess = tidyGuess(guessInput.value);
  if (!guess) {
    feedback.textContent = 'Type a compound word first. Empty guesses cost no sap.';
    return;
  }
  const answer = state.selectedRecipe[2];
  if (guess !== answer) {
    state.attempts += 1;
    state.score = Math.max(0, state.score - 1);
    const hint = state.attempts >= 2 ? `Try joining “${state.selectedRecipe[0]}” and “${state.selectedRecipe[1]}” into one word.` : 'Not quite. The clue is there if you want another try.';
    feedback.textContent = `That graft did not take. ${hint}`;
    feedback.classList.add('is-error');
    scoreLabel.textContent = `${state.score} SAP`;
    guessInput.select();
    return;
  }

  const recipe = state.selectedRecipe;
  state.used.add(recipe[2]);
  const points = recipe[2].length + 2;
  state.score += points;
  state.trail.push({ word: recipe[2], left: recipe[0], right: recipe[1], points, kept: null });
  state.pendingRecipe = recipe;
  state.phase = state.step + 1 >= TOTAL_GRAFTS ? 'complete' : 'keep';
  feedback.classList.remove('is-error');
  if (state.phase === 'complete') finishGame();
  else {
    render();
    rootChoiceGrid.querySelector('button')?.focus();
  }
}

function renderKeep() {
  keepArea.hidden = state.phase !== 'keep';
  if (keepArea.hidden) return;
  const recipe = state.pendingRecipe;
  craftedWord.textContent = recipe[2];
  rootChoiceGrid.replaceChildren();
  replantArea.hidden = true;
  const roots = [...new Set([recipe[0], recipe[1]])];
  const viableRoots = roots.filter((root) => available(root).length > 0);
  viableRoots.forEach((root, index) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'root-choice';
    button.dataset.rootChoice = ['A', 'S'][index];
    const graftCount = available(root).length;
    button.innerHTML = `<span class="root-choice-key">${['A', 'S'][index]}</span><span class="root-choice-glyph" aria-hidden="true">${ROOT_GLYPHS[root] ?? '✳'}</span><span class="root-choice-name">${root}</span><span class="root-choice-meta">${graftCount} fresh ${graftCount === 1 ? 'graft' : 'grafts'}</span><span class="root-choice-arrow" aria-hidden="true">↗</span>`;
    button.addEventListener('click', () => keepRoot(root));
    rootChoiceGrid.append(button);
  });
  if (viableRoots.length === 0) showReplantOptions();
}

function showReplantOptions() {
  replantArea.hidden = false;
  const roots = HUBS.filter((root) => available(root).length > 0).slice(0, 3);
  const cost = state.compostUsed ? 6 : 4;
  replantArea.innerHTML = `<p class="replant-copy">Both halves are resting. Replant from a familiar root and compost ${cost} sap.</p><div class="replant-options">${roots.map((root) => `<button class="replant-choice" type="button" data-replant="${root}">${ROOT_GLYPHS[root] ?? '✳'} &nbsp; ${root}</button>`).join('')}</div>`;
  replantArea.querySelectorAll('[data-replant]').forEach((button) => button.addEventListener('click', () => {
    state.score = Math.max(0, state.score - cost);
    state.compostUsed = true;
    state.trail.at(-1).kept = button.dataset.replant;
    state.root = button.dataset.replant;
    nextTurn();
  }));
}

function keepRoot(root) {
  if (root !== state.root) {
    state.score += 2;
    state.trail.at(-1).points += 2;
  }
  state.trail.at(-1).kept = root;
  state.root = root;
  nextTurn();
}

function nextTurn() {
  state.step += 1;
  state.phase = 'forge';
  state.pendingRecipe = null;
  dealOptions();
  render();
  $('#candidate-grid button')?.focus();
}

function finishGame() {
  playScreen.hidden = true;
  summary.hidden = true;
  resultScreen.hidden = false;
  $('#final-score').textContent = String(state.score);
  $('#result-copy').textContent = `${state.trail.length} compounds, grown one root at a time. Your trail started as “${state.trail[0].word}.”`;
  const finalTrail = $('#final-trail');
  finalTrail.replaceChildren();
  state.trail.forEach((entry) => {
    const row = document.createElement('li');
    row.innerHTML = `<span>${entry.left}</span><b aria-hidden="true">+</b><span>${entry.right}</span><i aria-hidden="true">→</i><strong>${entry.word}</strong>`;
    finalTrail.append(row);
  });
}

function render() {
  renderProgress();
  renderTrail();
  rootValue.innerHTML = `<span class="root-glyph" aria-hidden="true">${ROOT_GLYPHS[state.root] ?? '✳'}</span><span>${state.root}</span>`;
  phaseLabel.textContent = `GRAFT ${String(state.step + 1).padStart(2, '0')} OF ${String(TOTAL_GRAFTS).padStart(2, '0')}`;
  scoreLabel.textContent = `${state.score} SAP`;
  $('#forge-area').hidden = state.phase !== 'forge';
  renderCandidates();
  renderKeep();
  if (state.phase === 'forge') {
    guessForm.hidden = !state.selectedRecipe;
    if (state.selectedRecipe) guessPrefix.textContent = `${state.selectedRecipe[0]}  +  ${state.selectedRecipe[1]}`;
  }
}

document.querySelectorAll('.seed-option').forEach((button) => button.addEventListener('click', () => {
  seedRoot = button.dataset.root;
  document.querySelectorAll('.seed-option').forEach((other) => {
    const selected = other === button;
    other.classList.toggle('is-selected', selected);
    other.setAttribute('aria-pressed', String(selected));
  });
}));

$('#begin-button').addEventListener('click', () => startGame(seedRoot));
$('#again-button').addEventListener('click', () => startGame(seedRoot));
$('#leave-button').addEventListener('click', showIntro);
$('#guess-form').addEventListener('submit', submitGuess);
$('#howto-button').addEventListener('click', () => howtoDialog.showModal());

window.addEventListener('keydown', (event) => {
  if (!state || howtoDialog.open || event.ctrlKey || event.altKey || event.metaKey || event.target === guessInput) return;
  if (state.phase === 'forge') {
    const index = Number(event.key) - 1;
    if (index >= 0 && index < state.options.length) selectRecipe(state.options[index]);
  } else if (state.phase === 'keep') {
    const choices = [...rootChoiceGrid.querySelectorAll('[data-root-choice]')];
    const index = event.key.toLowerCase() === 'a' ? 0 : event.key.toLowerCase() === 's' ? 1 : -1;
    if (index >= 0 && choices[index]) choices[index].click();
  }
});




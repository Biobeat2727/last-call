import { loadContent, shuffle } from './util.js';

const QUESTIONS = loadContent('chopping.json');

const ROUNDS = 5;
const QUESTION_MS = 20_000;
const MINIGAME_MS = 15_000;
const SOLO_TARGET = 45; // taps a lone blocker must hit to survive
const CORRECT_POINTS = 500;
const CHOP_PENALTY = 1000;

// Phases: question -> results -> minigame -> judgment -> (next round | scores)
export class ChoppingBlock {
  id = 'chopping-block';
  name = 'The Chopping Block';

  constructor(room) {
    this.room = room;
    this.questions = shuffle(QUESTIONS).slice(0, ROUNDS);
    this.qIndex = 0;
    this.phase = 'question';
  }

  get q() {
    return this.questions[this.qIndex];
  }

  begin() {
    this.setupRound();
  }

  setupRound() {
    this.answers = new Map(); // playerId -> choice index
    this.block = []; // playerIds sent to the block
    this.taps = new Map(); // playerId -> tap count
    this.chopped = [];
    this.startQuestion();
  }

  startQuestion() {
    this.phase = 'question';
    this.room.setTimer(QUESTION_MS, () => {
      this.showResults();
      this.room.sync();
    });
  }

  hostNext() {
    if (this.phase === 'question') this.showResults();
    else if (this.phase === 'results') this.startMinigame();
    else if (this.phase === 'minigame') this.judgment();
    else if (this.phase === 'judgment') this.advance();
    else if (this.phase === 'scores') return this.room.endGame();
    this.room.sync();
  }

  hostSkip() {
    this.room.clearTimer();
    this.advance();
    this.room.sync();
  }

  advance() {
    this.qIndex++;
    if (this.qIndex >= this.questions.length) this.phase = 'scores';
    else this.setupRound();
  }

  showResults() {
    this.room.clearTimer();
    for (const p of this.room.activePlayers()) {
      if (this.answers.get(p.id) === this.q.correct) p.score += CORRECT_POINTS;
      else this.block.push(p.id);
    }
    this.phase = 'results';
  }

  startMinigame() {
    if (this.block.length === 0) {
      this.advance();
      return;
    }
    this.phase = 'minigame';
    this.block.forEach((id) => this.taps.set(id, 0));
    this.room.setTimer(MINIGAME_MS, () => {
      this.judgment();
      this.room.sync();
    });
  }

  judgment() {
    this.room.clearTimer();
    const ranked = [...this.block].sort((a, b) => (this.taps.get(a) || 0) - (this.taps.get(b) || 0));
    let losers;
    if (ranked.length === 1) {
      losers = (this.taps.get(ranked[0]) || 0) < SOLO_TARGET ? ranked : [];
    } else {
      losers = ranked.slice(0, Math.floor(ranked.length / 2));
    }
    for (const id of losers) {
      const p = this.room.players.get(id);
      if (p) {
        p.score -= CHOP_PENALTY;
        p.ghost = true;
      }
    }
    this.chopped = losers;
    this.phase = 'judgment';
  }

  playerAction(player, action) {
    if (action.type === 'answer' && this.phase === 'question') {
      if (this.answers.has(player.id)) return; // first answer locks
      const choice = Number(action.choice);
      if (!this.q.choices[choice]) return;
      this.answers.set(player.id, choice);
      const active = this.room.activePlayers();
      if (active.length > 0 && active.every((p) => this.answers.has(p.id))) this.showResults();
      this.room.sync();
    } else if (action.type === 'tap' && this.phase === 'minigame' && this.taps.has(player.id)) {
      this.taps.set(player.id, this.taps.get(player.id) + 1);
      this.room.syncSoon();
    }
  }

  chip(id) {
    const p = this.room.players.get(id);
    return p ? { id: p.id, name: p.name, avatar: p.avatar } : { id, name: '?', avatar: '❓' };
  }

  publicData() {
    const base = {
      round: Math.min(this.qIndex + 1, this.questions.length),
      totalRounds: this.questions.length,
      question: this.q?.question ?? null,
      choices: this.q?.choices ?? null,
    };
    if (this.phase === 'question')
      return { ...base, answered: this.answers.size, expected: this.room.activePlayers().length };
    if (this.phase === 'results') {
      const counts = this.q.choices.map((_, i) => [...this.answers.values()].filter((c) => c === i).length);
      return { ...base, correct: this.q.correct, counts, block: this.block.map((id) => this.chip(id)) };
    }
    if (this.phase === 'minigame')
      return {
        block: this.block
          .map((id) => ({ ...this.chip(id), taps: this.taps.get(id) || 0 }))
          .sort((a, b) => b.taps - a.taps),
        soloTarget: this.block.length === 1 ? SOLO_TARGET : null,
      };
    if (this.phase === 'judgment')
      return {
        chopped: this.chopped.map((id) => ({ ...this.chip(id), taps: this.taps.get(id) || 0 })),
        survived: this.block
          .filter((id) => !this.chopped.includes(id))
          .map((id) => ({ ...this.chip(id), taps: this.taps.get(id) || 0 })),
        penalty: CHOP_PENALTY,
      };
    return base;
  }

  privateData(player) {
    if (this.phase === 'question')
      return { choice: this.answers.has(player.id) ? this.answers.get(player.id) : null };
    if (this.phase === 'results') return { onBlock: this.block.includes(player.id) };
    if (this.phase === 'minigame')
      return { onBlock: this.taps.has(player.id), myTaps: this.taps.get(player.id) || 0 };
    if (this.phase === 'judgment')
      return { chopped: this.chopped.includes(player.id), onBlock: this.block.includes(player.id) };
    return {};
  }
}

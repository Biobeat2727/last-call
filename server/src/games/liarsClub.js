import { loadContent, shuffle, normalize } from './util.js';

const QUESTIONS = loadContent('liars.json');

const ROUNDS = 5;
const WRITING_MS = 45_000;
const VOTING_MS = 30_000;

// Phases: prompt -> writing -> voting -> reveal -> (next round | scores)
export class LiarsClub {
  id = 'liars-club';
  name = "The Liar's Club";

  constructor(room) {
    this.room = room;
    this.questions = shuffle(QUESTIONS).slice(0, ROUNDS);
    this.qIndex = 0;
    this.phase = 'prompt';
  }

  get q() {
    return this.questions[this.qIndex];
  }

  begin() {
    this.setupRound();
  }

  setupRound() {
    this.phase = 'prompt';
    this.lies = new Map(); // playerId -> lie text
    this.votes = new Map(); // playerId -> option index
    this.options = null;
    this.deltas = new Map();
  }

  hostNext() {
    if (this.phase === 'prompt') this.startWriting();
    else if (this.phase === 'writing') this.startVoting();
    else if (this.phase === 'voting') this.reveal();
    else if (this.phase === 'reveal') this.advance();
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

  startWriting() {
    this.phase = 'writing';
    this.room.setTimer(WRITING_MS, () => {
      this.startVoting();
      this.room.sync();
    });
  }

  startVoting() {
    this.room.clearTimer();
    // Merge identical lies so duplicates appear once with shared credit
    const groups = new Map();
    for (const [pid, text] of this.lies) {
      const key = normalize(text);
      if (!groups.has(key)) groups.set(key, { text, authorIds: [] });
      groups.get(key).authorIds.push(pid);
    }
    this.options = shuffle([...groups.values(), { text: this.q.answer, authorIds: [], isTruth: true }]);
    this.phase = 'voting';
    this.room.setTimer(VOTING_MS, () => {
      this.reveal();
      this.room.sync();
    });
  }

  reveal() {
    this.room.clearTimer();
    const bump = (id, n) => {
      this.deltas.set(id, (this.deltas.get(id) || 0) + n);
      const p = this.room.players.get(id);
      if (p) p.score += n;
    };
    for (const [pid, idx] of this.votes) {
      const opt = this.options[idx];
      if (!opt) continue;
      if (opt.isTruth) bump(pid, 1000);
      else opt.authorIds.forEach((author) => bump(author, 500));
    }
    this.phase = 'reveal';
  }

  allIn(map) {
    const active = this.room.activePlayers();
    return active.length > 0 && active.every((p) => map.has(p.id));
  }

  playerAction(player, action) {
    if (action.type === 'lie' && this.phase === 'writing') {
      const text = String(action.text || '').trim().slice(0, 60);
      if (!text) return;
      if (normalize(text) === normalize(this.q.answer)) {
        return this.room.toast(player, "Too close to the truth. Lie harder.");
      }
      this.lies.set(player.id, text);
      if (this.allIn(this.lies)) this.startVoting();
      this.room.sync();
    } else if (action.type === 'vote' && this.phase === 'voting') {
      const idx = Number(action.index);
      const opt = this.options?.[idx];
      if (!opt) return;
      if (opt.authorIds.includes(player.id)) {
        return this.room.toast(player, "You can't vote for your own lie.");
      }
      this.votes.set(player.id, idx);
      if (this.allIn(this.votes)) this.reveal();
      this.room.sync();
    }
  }

  publicData() {
    const base = {
      round: Math.min(this.qIndex + 1, this.questions.length),
      totalRounds: this.questions.length,
      fact: this.q?.fact ?? null,
      category: this.q?.category ?? null,
    };
    const expected = this.room.activePlayers().length;
    if (this.phase === 'writing') return { ...base, submitted: this.lies.size, expected };
    if (this.phase === 'voting')
      return { ...base, options: this.options.map((o) => ({ text: o.text })), voted: this.votes.size, expected };
    if (this.phase === 'reveal') {
      const nameOf = (id) => this.room.players.get(id)?.name ?? '?';
      return {
        ...base,
        answer: this.q.answer,
        results: this.options.map((o, i) => ({
          text: o.text,
          isTruth: !!o.isTruth,
          authors: o.authorIds.map(nameOf),
          voters: [...this.votes.entries()].filter(([, v]) => v === i).map(([pid]) => nameOf(pid)),
        })),
        deltas: [...this.deltas.entries()]
          .map(([id, delta]) => ({ id, name: nameOf(id), delta }))
          .sort((a, b) => b.delta - a.delta),
      };
    }
    return base;
  }

  privateData(player) {
    if (this.phase === 'writing')
      return { submitted: this.lies.has(player.id), myLie: this.lies.get(player.id) ?? null };
    if (this.phase === 'voting')
      return {
        votedIndex: this.votes.has(player.id) ? this.votes.get(player.id) : null,
        mine: this.options.map((o) => o.authorIds.includes(player.id)),
      };
    return {};
  }
}

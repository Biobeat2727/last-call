import QUESTIONS from '../../../content/liars.json';
import { shuffle, normalize, mapToArray, arrayToMap } from '../util';
import type { EnginePlayer, GameEngine, RoomLike } from '../types';

const ROUNDS = 5;
const WRITING_MS = 45_000;
const VOTING_MS = 30_000;

interface LiarQuestion {
  category: string;
  fact: string;
  answer: string;
}

interface Option {
  text: string;
  authorIds: string[];
  isTruth?: boolean;
}

type Phase = 'prompt' | 'writing' | 'voting' | 'reveal' | 'scores';

// Phases: prompt -> writing -> voting -> reveal -> (next round | scores)
export class LiarsClub implements GameEngine {
  id = 'liars-club' as const;
  name = "The Liar's Club";

  room: RoomLike;
  questions: LiarQuestion[] = [];
  qIndex = 0;
  phase: Phase = 'prompt';
  lies = new Map<string, string>();
  votes = new Map<string, number>();
  options: Option[] | null = null;
  deltas = new Map<string, number>();

  constructor(room: RoomLike, snapshot?: unknown) {
    this.room = room;
    if (snapshot) this.restore(snapshot);
    else this.questions = shuffle(QUESTIONS as LiarQuestion[]).slice(0, ROUNDS);
  }

  get q() {
    return this.questions[this.qIndex];
  }

  begin() {
    this.setupRound();
  }

  setupRound() {
    this.phase = 'prompt';
    this.lies = new Map();
    this.votes = new Map();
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
    const groups = new Map<string, Option>();
    for (const [pid, text] of this.lies) {
      const key = normalize(text);
      if (!groups.has(key)) groups.set(key, { text, authorIds: [] });
      groups.get(key)!.authorIds.push(pid);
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
    const bump = (id: string, n: number) => {
      this.deltas.set(id, (this.deltas.get(id) || 0) + n);
      const p = this.room.players.get(id);
      if (p) p.score += n;
    };
    for (const [pid, idx] of this.votes) {
      const opt = this.options?.[idx];
      if (!opt) continue;
      if (opt.isTruth) bump(pid, 1000);
      else opt.authorIds.forEach((author) => bump(author, 500));
    }
    this.phase = 'reveal';
  }

  allIn(map: Map<string, unknown>) {
    const active = this.room.activePlayers();
    return active.length > 0 && active.every((p) => map.has(p.id));
  }

  playerAction(player: EnginePlayer, action: Record<string, unknown>) {
    if (action.type === 'lie' && this.phase === 'writing') {
      const text = String(action.text || '').trim().slice(0, 60);
      if (!text) return;
      if (normalize(text) === normalize(this.q.answer)) {
        return this.room.toast(player, 'Too close to the truth. Lie harder.');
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
      return { ...base, options: this.options!.map((o) => ({ text: o.text })), voted: this.votes.size, expected };
    if (this.phase === 'reveal') {
      const nameOf = (id: string) => this.room.players.get(id)?.name ?? '?';
      return {
        ...base,
        answer: this.q.answer,
        results: this.options!.map((o, i) => ({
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

  privateData(player: EnginePlayer) {
    if (this.phase === 'writing')
      return { submitted: this.lies.has(player.id), myLie: this.lies.get(player.id) ?? null };
    if (this.phase === 'voting')
      return {
        votedIndex: this.votes.has(player.id) ? this.votes.get(player.id) : null,
        mine: this.options!.map((o) => o.authorIds.includes(player.id)),
      };
    return {};
  }

  snapshot() {
    return {
      questions: this.questions,
      qIndex: this.qIndex,
      phase: this.phase,
      lies: mapToArray(this.lies),
      votes: mapToArray(this.votes),
      options: this.options,
      deltas: mapToArray(this.deltas),
    };
  }

  restore(data: unknown) {
    const d = data as ReturnType<LiarsClub['snapshot']>;
    this.questions = d.questions;
    this.qIndex = d.qIndex;
    this.phase = d.phase;
    this.lies = arrayToMap(d.lies);
    this.votes = arrayToMap(d.votes);
    this.options = d.options;
    this.deltas = arrayToMap(d.deltas);
  }
}

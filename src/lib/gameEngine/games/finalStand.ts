import QUESTIONS from '../../../content/finalstand.json';
import { shuffle, mapToArray, arrayToMap, setToArray, arrayToSet } from '../util';
import type { EnginePlayer, GameEngine, RoomLike } from '../types';

const ROUNDS = 10;
const QUESTION_MS = 12_000;
const REVEAL_MS = 4_000;
const CORRECT_POINTS = 500;

interface StandQuestion {
  statement: string;
  answer: boolean;
}

type Phase = 'question' | 'reveal' | 'scores';

// Phases: question -> reveal -> (next round | scores). Rapid fire: auto-advances.
export class FinalStand implements GameEngine {
  id = 'final-stand' as const;
  name = 'The Final Stand';

  room: RoomLike;
  questions: StandQuestion[] = [];
  qIndex = 0;
  phase: Phase = 'question';
  charges = new Map<string, boolean>(); // playerId -> has unused sabotage
  answers = new Map<string, boolean>();
  sabotagedThisQ = new Set<string>();
  sabotageEvents: { from: string; to: string }[] = [];
  topIds = new Set<string>();
  bottomIds = new Set<string>();
  revealInfo: { correct: string[]; wrong: string[] } = { correct: [], wrong: [] };

  constructor(room: RoomLike, snapshot?: unknown) {
    this.room = room;
    if (snapshot) {
      this.restore(snapshot);
    } else {
      this.questions = shuffle(QUESTIONS as StandQuestion[]).slice(0, ROUNDS);
      room.players.forEach((p) => this.charges.set(p.id, true));
    }
  }

  get q() {
    return this.questions[this.qIndex];
  }

  begin() {
    this.startQuestion();
  }

  halves() {
    const sorted = this.room.activePlayers().sort((a, b) => b.score - a.score);
    const cut = Math.ceil(sorted.length / 2);
    return { top: sorted.slice(0, cut), bottom: sorted.slice(cut) };
  }

  startQuestion() {
    this.phase = 'question';
    this.answers = new Map();
    this.sabotagedThisQ = new Set();
    this.sabotageEvents = [];
    const { top, bottom } = this.halves();
    this.topIds = new Set(top.map((p) => p.id));
    this.bottomIds = new Set(bottom.map((p) => p.id));
    this.room.setTimer(QUESTION_MS, () => {
      this.reveal();
      this.room.sync();
    });
  }

  reveal() {
    this.room.clearTimer();
    this.phase = 'reveal';
    const correct: string[] = [];
    const wrong: string[] = [];
    for (const p of this.room.activePlayers()) {
      if (!this.answers.has(p.id)) {
        wrong.push(p.name);
        continue;
      }
      if (this.answers.get(p.id) === this.q.answer) {
        p.score += CORRECT_POINTS;
        correct.push(p.name);
      } else {
        wrong.push(p.name);
      }
    }
    this.revealInfo = { correct, wrong };
    this.room.setTimer(REVEAL_MS, () => {
      this.advance();
      this.room.sync();
    });
  }

  advance() {
    this.room.clearTimer();
    this.qIndex++;
    if (this.qIndex >= this.questions.length) this.phase = 'scores';
    else this.startQuestion();
  }

  hostNext() {
    if (this.phase === 'question') this.reveal();
    else if (this.phase === 'reveal') this.advance();
    else if (this.phase === 'scores') return this.room.endGame();
    this.room.sync();
  }

  hostSkip() {
    this.room.clearTimer();
    this.advance();
    this.room.sync();
  }

  playerAction(player: EnginePlayer, action: Record<string, unknown>) {
    if (action.type === 'answer' && this.phase === 'question') {
      if (this.answers.has(player.id)) return;
      this.answers.set(player.id, !!action.value);
      const active = this.room.activePlayers();
      if (active.length > 0 && active.every((p) => this.answers.has(p.id))) this.reveal();
      this.room.sync();
    } else if (action.type === 'sabotage' && this.phase === 'question') {
      if (!this.charges.get(player.id) || !this.bottomIds.has(player.id)) return;
      const target = this.room.players.get(action.targetId as string);
      if (!target || !this.topIds.has(target.id) || this.sabotagedThisQ.has(target.id)) {
        return this.room.toast(player, 'Target unavailable — pick someone else.');
      }
      this.charges.set(player.id, false);
      this.sabotagedThisQ.add(target.id);
      this.sabotageEvents.push({ from: player.name, to: target.name });
      this.room.toast(target, `${player.name} sabotaged you!`);
      this.room.sync();
    }
  }

  publicData() {
    const base = { round: Math.min(this.qIndex + 1, this.questions.length), totalRounds: this.questions.length };
    if (this.phase === 'question')
      return {
        ...base,
        statement: this.q.statement,
        answered: this.answers.size,
        expected: this.room.activePlayers().length,
        sabotages: this.sabotageEvents,
      };
    if (this.phase === 'reveal')
      return {
        ...base,
        statement: this.q.statement,
        answer: this.q.answer,
        correct: this.revealInfo.correct,
        wrong: this.revealInfo.wrong,
        sabotages: this.sabotageEvents,
      };
    return base;
  }

  privateData(player: EnginePlayer) {
    if (this.phase === 'question') {
      const canSabotage = this.charges.get(player.id) && this.bottomIds.has(player.id);
      return {
        answered: this.answers.has(player.id) ? this.answers.get(player.id) : null,
        sabotaged: this.sabotagedThisQ.has(player.id),
        sabotage: canSabotage
          ? {
              targets: [...this.topIds]
                .filter((id) => !this.sabotagedThisQ.has(id))
                .map((id) => {
                  const t = this.room.players.get(id);
                  return { id, name: t?.name ?? '?', avatar: t?.avatar ?? '❓' };
                }),
            }
          : null,
      };
    }
    if (this.phase === 'reveal') {
      const mine = this.answers.has(player.id) ? this.answers.get(player.id) : null;
      return { answered: mine, wasCorrect: mine !== null && mine === this.q.answer };
    }
    return {};
  }

  snapshot() {
    return {
      questions: this.questions,
      qIndex: this.qIndex,
      phase: this.phase,
      charges: mapToArray(this.charges),
      answers: mapToArray(this.answers),
      sabotagedThisQ: setToArray(this.sabotagedThisQ),
      sabotageEvents: this.sabotageEvents,
      topIds: setToArray(this.topIds),
      bottomIds: setToArray(this.bottomIds),
      revealInfo: this.revealInfo,
    };
  }

  restore(data: unknown) {
    const d = data as ReturnType<FinalStand['snapshot']>;
    this.questions = d.questions;
    this.qIndex = d.qIndex;
    this.phase = d.phase;
    this.charges = arrayToMap(d.charges);
    this.answers = arrayToMap(d.answers);
    this.sabotagedThisQ = arrayToSet(d.sabotagedThisQ);
    this.sabotageEvents = d.sabotageEvents;
    this.topIds = arrayToSet(d.topIds);
    this.bottomIds = arrayToSet(d.bottomIds);
    this.revealInfo = d.revealInfo;
  }
}

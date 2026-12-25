import type { GameHandleState } from './types';

export const liveGameState: GameHandleState = {
  screen: 'title',
  mode: 'tower',
  skillFloor: 'addition',
  score: 0,
  gems: 0,
  lives: 3,
  room: 0,
  totalRooms: 30,
  tier: 1,
  streak: 0,
  selectedChoice: 0,
  inputMode: 'choice',
  typedAnswer: '',
  stackedFocusedBox: '',
  wrongAttempts: 0,
  gargoyleActive: false,
  bossActive: false,
  bossName: null,
  bossHp: 0,
  bossMaxHp: 0,
  timeRemaining: 0,
  endingType: null,
  player: { x: 0, y: 0, state: 'idle' },
};

export function syncGameState(partial: Partial<GameHandleState>): void {
  Object.assign(liveGameState, partial);
}

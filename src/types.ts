export type WeaponType = 'AR' | 'Gold' | 'Sniper';

export type GameState = 'lobby' | 'playing' | 'gameover';

export type MatchMode = 'offline' | 'duel';

export interface LobbyPlayer {
  id: string;
  name: string;
  available: boolean;
}

export interface DuelInvite {
  from: string;
  fromId: string;
}

export interface OpponentState {
  id: string;
  name: string;
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  hp: number;
  weapon: WeaponType;
  isDead: boolean;
}

export interface BotState {
  id: string;
  x: number;
  y: number;
  z: number;
  hp: number;
  maxHp: number;
  speed: number;
  lastDamageTime: number;
}

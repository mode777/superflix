import type { CrtOverrides } from './crt/params';

export type PlayerStatus = 'idle' | 'loading' | 'playing' | 'paused' | 'error';

export type SaveSlot = 'auto' | 'slot1' | 'slot2' | 'slot3';

/**
 * Player 1 buttons the on-screen pad can hold. Names are RetroArch's
 * `input_player1_<button>` config keys, so a press follows the live bind.
 */
export const PAD_BUTTONS = [
  'a',
  'b',
  'x',
  'y',
  'l',
  'r',
  'start',
  'select',
  'up',
  'down',
  'left',
  'right',
] as const;

export type PadButton = (typeof PAD_BUTTONS)[number];

export const SAVE_SLOTS: { value: SaveSlot; label: string }[] = [
  { value: 'auto', label: 'Auto' },
  { value: 'slot1', label: 'Slot 1' },
  { value: 'slot2', label: 'Slot 2' },
  { value: 'slot3', label: 'Slot 3' },
];

export interface RuntimeState {
  status: PlayerStatus;
  gameId: string | null;
  elapsedMs: number;
  error: string | null;
}

export interface EmulatorSettings {
  crt: boolean;
  volume: number;
  muted: boolean;
  crtParams: CrtOverrides;
}

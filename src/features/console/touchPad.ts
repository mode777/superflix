import { PAD_BUTTONS, type PadButton } from './types';

export type DpadDirection = Extract<PadButton, 'up' | 'down' | 'left' | 'right'>;

export type ButtonSet = ReadonlySet<PadButton>;

export const NO_BUTTONS: ButtonSet = new Set();

/** Fraction of the D-pad size that is the centre dead zone. */
export const DPAD_DEAD_ZONE = 0.14;

/** tan(60°): a direction is engaged within 60° of its axis. */
const SECTOR_BIAS = Math.sqrt(3);

const NO_DIRECTIONS: readonly DpadDirection[] = [];

export function isPadButton(value: unknown): value is PadButton {
  return typeof value === 'string' && (PAD_BUTTONS as readonly string[]).includes(value);
}

/**
 * Resolves the D-pad directions for a touch offset from the pad centre.
 *
 * Each cardinal direction owns a 60° sector around its axis; the 30° sectors
 * between them engage both neighbours, so a diagonal needs a deliberate corner
 * press while a slightly off-axis touch stays on one axis. Touches inside the
 * dead zone (the pivot) engage nothing.
 */
export function dpadDirections(
  dx: number,
  dy: number,
  deadZone: number,
): readonly DpadDirection[] {
  if (Math.hypot(dx, dy) < deadZone) return NO_DIRECTIONS;
  const horizontal = Math.abs(dy) <= Math.abs(dx) * SECTOR_BIAS;
  const vertical = Math.abs(dx) <= Math.abs(dy) * SECTOR_BIAS;
  if (!horizontal && !vertical) return NO_DIRECTIONS;
  if (horizontal && vertical) return [dx > 0 ? 'right' : 'left', dy > 0 ? 'down' : 'up'];
  return [horizontal ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up'];
}

/**
 * Finds the pad button represented by `element` (or an ancestor), provided it
 * lies inside `root`. Used for sliding between face buttons and for the
 * slide-off cancel; anything else resolves to no button.
 */
export function padButtonFrom(element: Element | null, root: Element | null): PadButton | null {
  const button = element?.closest('[data-pad-button]');
  if (!button || !root?.contains(button)) return null;
  const name = button.getAttribute('data-pad-button');
  return isPadButton(name) ? name : null;
}

export function only(button: PadButton | null): ButtonSet {
  return button ? new Set([button]) : NO_BUTTONS;
}

export function sameButtons(a: ButtonSet, b: ButtonSet): boolean {
  return a.size === b.size && [...a].every((button) => b.has(button));
}

/** Union of every finger's buttons: what the emulator must currently hold. */
export function unionOf(pointers: Iterable<ButtonSet>): ButtonSet {
  const union = new Set<PadButton>();
  for (const buttons of pointers) {
    for (const button of buttons) union.add(button);
  }
  return union.size > 0 ? union : NO_BUTTONS;
}

export interface HeldButtons {
  get(): ButtonSet;
  /** Replaces the held set; returns true when it changed. */
  set(next: ButtonSet): boolean;
  subscribe(listener: () => void): () => void;
}

/**
 * The buttons currently held on the pad. Held state mirrors the emulator's
 * key state rather than React render flow: lifecycle effects release buttons
 * too, so the component reads it like any other external store.
 */
export function createHeldButtons(): HeldButtons {
  let current: ButtonSet = NO_BUTTONS;
  const listeners = new Set<() => void>();
  return {
    get: () => current,
    set(next) {
      if (sameButtons(current, next)) return false;
      current = next;
      for (const listener of listeners) listener();
      return true;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}

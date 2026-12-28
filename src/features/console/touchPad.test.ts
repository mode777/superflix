import { describe, expect, it } from 'vitest';
import {
  dpadDirections,
  createHeldButtons,
  padButtonFrom,
  only,
  unionOf,
  type ButtonSet,
} from './touchPad';

const DEAD_ZONE = 14;

function set(...buttons: string[]): ButtonSet {
  return new Set(buttons) as ButtonSet;
}

describe('dpadDirections', () => {
  it('engages a single cardinal direction on each axis', () => {
    expect(dpadDirections(40, 0, DEAD_ZONE)).toEqual(['right']);
    expect(dpadDirections(-40, 0, DEAD_ZONE)).toEqual(['left']);
    expect(dpadDirections(0, 40, DEAD_ZONE)).toEqual(['down']);
    expect(dpadDirections(0, -40, DEAD_ZONE)).toEqual(['up']);
  });

  it('engages both directions in the corners', () => {
    expect(dpadDirections(30, 30, DEAD_ZONE)).toEqual(['right', 'down']);
    expect(dpadDirections(-30, 30, DEAD_ZONE)).toEqual(['left', 'down']);
    expect(dpadDirections(-30, -30, DEAD_ZONE)).toEqual(['left', 'up']);
    expect(dpadDirections(30, -30, DEAD_ZONE)).toEqual(['right', 'up']);
  });

  it('keeps a near-axis touch on one axis', () => {
    // 25° off horizontal: the 60° cardinal sector wins over the diagonal.
    expect(dpadDirections(Math.cos(0.44) * 40, Math.sin(0.44) * 40, DEAD_ZONE)).toEqual(['right']);
    // 25° off vertical.
    expect(dpadDirections(Math.sin(0.44) * 40, Math.cos(0.44) * 40, DEAD_ZONE)).toEqual(['down']);
  });

  it('treats the centre as a dead zone', () => {
    expect(dpadDirections(0, 0, DEAD_ZONE)).toEqual([]);
    expect(dpadDirections(10, 5, DEAD_ZONE)).toEqual([]);
  });

  it('follows a finger rolled beyond the pad edge', () => {
    expect(dpadDirections(200, 0, DEAD_ZONE)).toEqual(['right']);
    expect(dpadDirections(0, 200, DEAD_ZONE)).toEqual(['down']);
  });
});

describe('padButtonFrom', () => {
  it('resolves the element or an ancestor carrying the button', () => {
    const root = document.createElement('div');
    root.innerHTML = '<button data-pad-button="a"><span>A</span></button>';
    const label = root.querySelector('span');

    expect(padButtonFrom(label, root)).toBe('a');
  });

  it('ignores buttons outside the cluster and unknown names', () => {
    const root = document.createElement('div');
    root.innerHTML = '<button data-pad-button="a">A</button>';
    const outside = document.createElement('button');
    outside.setAttribute('data-pad-button', 'b');
    const bogus = document.createElement('button');
    bogus.setAttribute('data-pad-button', 'turbo');
    root.append(bogus);

    expect(padButtonFrom(outside, root)).toBeNull();
    expect(padButtonFrom(bogus, root)).toBeNull();
    expect(padButtonFrom(null, root)).toBeNull();
    expect(padButtonFrom(root.firstElementChild, null)).toBeNull();
  });
});

describe('held buttons', () => {
  it('unions every finger and releases what no finger holds', () => {
    const right = set('right');
    const b = set('b');
    const fingers = new Map<number, ButtonSet>([
      [1, right],
      [2, b],
    ]);

    expect([...unionOf(fingers.values())].sort()).toEqual(['b', 'right']);
    fingers.delete(1);
    expect([...unionOf(fingers.values())]).toEqual(['b']);
    fingers.delete(2);
    expect(unionOf(fingers.values()).size).toBe(0);
  });

  it('reports the same set for a single button', () => {
    expect([...only('start')]).toEqual(['start']);
    expect(only(null).size).toBe(0);
  });

  it('notifies subscribers only when the held set changes', () => {
    const store = createHeldButtons();
    const listener = vi.fn();
    store.subscribe(listener);

    expect(store.set(set('right'))).toBe(true);
    expect(store.set(new Set(['right']) as ButtonSet)).toBe(false);
    expect(store.set(new Set(['right', 'a']) as ButtonSet)).toBe(true);
    expect([...store.get()].sort()).toEqual(['a', 'right']);
    expect(listener).toHaveBeenCalledTimes(2);
  });
});

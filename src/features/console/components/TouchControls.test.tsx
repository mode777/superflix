import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { emulatorService } from '../services';
import { TouchControls } from './TouchControls';

let pressDown: Mock;
let pressUp: Mock;

/** Centre at (60, 60), 120px square: the right arm spans x 80..120, y 40..80. */
const DPAD_RECT = {
  left: 0,
  top: 0,
  width: 120,
  height: 120,
  right: 120,
  bottom: 120,
  x: 0,
  y: 0,
  toJSON: () => ({}),
} as DOMRect;

function setup(enabled = true) {
  const view = render(<TouchControls enabled={enabled} variant="inline" />);
  const dpad = screen.getByTestId('dpad');
  vi.spyOn(dpad, 'getBoundingClientRect').mockReturnValue(DPAD_RECT);
  return { ...view, dpad };
}

function pad(name: string) {
  return screen.getByTestId(`pad-${name}`);
}

/** jsdom has no hit-testing; tests decide what sits under a moving finger. */
function stubHitTest(initial: Element | null) {
  const hit = vi.fn(() => initial);
  Object.defineProperty(document, 'elementFromPoint', { configurable: true, value: hit });
  return hit;
}

function holdDpad(dpad: HTMLElement, x: number, y: number, pointerId = 1) {
  fireEvent.pointerDown(dpad, { pointerId, clientX: x, clientY: y });
}

beforeEach(() => {
  pressDown = vi.spyOn(emulatorService, 'pressDown').mockImplementation(() => {});
  pressUp = vi.spyOn(emulatorService, 'pressUp').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TouchControls face, shoulder and menu buttons', () => {
  it('holds a face button until the finger lifts', () => {
    setup();

    fireEvent.pointerDown(pad('a'), { pointerId: 1, clientX: 10, clientY: 10 });
    expect(pressDown).toHaveBeenCalledExactlyOnceWith('a');
    expect(pad('a')).toHaveAttribute('data-active');

    fireEvent.pointerUp(pad('a'), { pointerId: 1 });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('a');
    expect(pad('a')).not.toHaveAttribute('data-active');
  });

  it('maps every control to the same-named button', () => {
    setup();

    for (const name of ['l', 'r', 'start', 'select', 'b', 'x', 'y']) {
      fireEvent.pointerDown(pad(name), { pointerId: 1 });
      fireEvent.pointerUp(pad(name), { pointerId: 1 });
    }

    expect(pressDown.mock.calls.map(([button]) => button)).toEqual([
      'l',
      'r',
      'start',
      'select',
      'b',
      'x',
      'y',
    ]);
  });

  it('releases a face button slid off, and rolls onto its neighbour', () => {
    setup();
    const cluster = screen.getByTestId('face-buttons');
    fireEvent.pointerDown(pad('x'), { pointerId: 1 });

    const hit = stubHitTest(cluster);
    fireEvent.pointerMove(cluster, { pointerId: 1, clientX: 70, clientY: 70 });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('x');

    hit.mockReturnValue(pad('a'));
    fireEvent.pointerMove(cluster, { pointerId: 1, clientX: 110, clientY: 60 });
    expect(pressDown).toHaveBeenLastCalledWith('a');
    expect(pad('a')).toHaveAttribute('data-active');

    fireEvent.pointerUp(cluster, { pointerId: 1 });
    expect(pressUp).toHaveBeenLastCalledWith('a');
  });

  it('is labelled and grouped for assistive technology', () => {
    setup();

    expect(screen.getByRole('group', { name: 'D-pad' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Face buttons' })).toBeInTheDocument();
    for (const name of ['A', 'B', 'X', 'Y', 'L', 'R', 'Start', 'Select', 'Up', 'Down', 'Left', 'Right']) {
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    }
  });
});

describe('TouchControls D-pad', () => {
  it('engages the direction under the finger and follows a roll', () => {
    const { dpad } = setup();

    holdDpad(dpad, 100, 60);
    expect(pressDown).toHaveBeenCalledExactlyOnceWith('right');
    expect(pad('right')).toHaveAttribute('data-active');

    fireEvent.pointerMove(dpad, { pointerId: 1, clientX: 60, clientY: 100 });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('right');
    expect(pressDown).toHaveBeenLastCalledWith('down');
    expect(pad('down')).toHaveAttribute('data-active');
    expect(pad('right')).not.toHaveAttribute('data-active');

    fireEvent.pointerMove(dpad, { pointerId: 1, clientX: 60, clientY: 20 });
    expect(pressUp).toHaveBeenLastCalledWith('down');
    expect(pressDown).toHaveBeenLastCalledWith('up');

    fireEvent.pointerUp(dpad, { pointerId: 1 });
    expect(pressUp).toHaveBeenLastCalledWith('up');
    expect(pressUp).toHaveBeenCalledTimes(3);
  });

  it('engages both directions in a corner', () => {
    const { dpad } = setup();

    holdDpad(dpad, 100, 100);

    expect(pressDown.mock.calls.map(([button]) => button)).toEqual(['right', 'down']);
    expect(pad('right')).toHaveAttribute('data-active');
    expect(pad('down')).toHaveAttribute('data-active');
  });

  it('ignores the centre dead zone', () => {
    const { dpad } = setup();

    holdDpad(dpad, 62, 60);

    expect(pressDown).not.toHaveBeenCalled();
  });
});

describe('TouchControls with several fingers', () => {
  it('tracks the D-pad and a face button independently', () => {
    const { dpad } = setup();

    holdDpad(dpad, 100, 60, 1);
    fireEvent.pointerDown(pad('b'), { pointerId: 2 });
    expect(pressDown.mock.calls.map(([button]) => button)).toEqual(['right', 'b']);

    fireEvent.pointerUp(dpad, { pointerId: 1 });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('right');
    expect(pad('b')).toHaveAttribute('data-active');
  });
});

describe('TouchControls safety releases', () => {
  it('sends nothing while paused and releases what was held', () => {
    const { dpad, rerender } = setup();
    holdDpad(dpad, 100, 60);

    rerender(<TouchControls enabled={false} variant="inline" />);
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('right');
    expect(pad('right')).not.toHaveAttribute('data-active');
    expect(screen.getByTestId('touch-pad')).toHaveClass('opacity-50');

    pressDown.mockClear();
    holdDpad(dpad, 100, 60);
    fireEvent.pointerDown(pad('a'), { pointerId: 2 });
    expect(pressDown).not.toHaveBeenCalled();
  });

  it('releases on window blur and when the page is hidden', () => {
    const { dpad } = setup();
    holdDpad(dpad, 100, 60);

    fireEvent(window, new Event('blur'));
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('right');

    holdDpad(dpad, 100, 60);
    fireEvent(document, new Event('visibilitychange'));
    expect(pressUp).toHaveBeenCalledTimes(2);
  });

  it('releases when unmounted', () => {
    const { dpad, unmount } = setup();
    holdDpad(dpad, 20, 60);

    unmount();

    expect(pressUp).toHaveBeenCalledExactlyOnceWith('left');
  });
});

describe('TouchControls keyboard and assistive activation', () => {
  it('holds with Space and Enter, ignoring key repeat', () => {
    setup();
    const start = pad('start');

    fireEvent.keyDown(start, { key: ' ' });
    fireEvent.keyDown(start, { key: ' ', repeat: true });
    expect(pressDown).toHaveBeenCalledExactlyOnceWith('start');
    fireEvent.keyUp(start, { key: ' ' });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('start');

    fireEvent.keyDown(start, { key: 'Enter' });
    fireEvent.keyUp(start, { key: 'Enter' });
    expect(pressDown).toHaveBeenCalledTimes(2);
    expect(pressUp).toHaveBeenCalledTimes(2);
  });

  it('taps for assistive technology and ignores pointer clicks', () => {
    vi.useFakeTimers();
    setup();

    fireEvent.click(pad('start'), { detail: 0 });
    expect(pressDown).toHaveBeenCalledExactlyOnceWith('start');
    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(pressUp).toHaveBeenCalledExactlyOnceWith('start');

    fireEvent.click(pad('select'), { detail: 1 });
    expect(pressDown).toHaveBeenCalledTimes(1);

    vi.useRealTimers();
  });
});

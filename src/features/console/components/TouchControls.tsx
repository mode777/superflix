import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from 'react';
import { cn } from '@/lib/cn';
import { emulatorService } from '../services';
import type { PadButton } from '../types';
import {
  createHeldButtons,
  DPAD_DEAD_ZONE,
  dpadDirections,
  only,
  padButtonFrom,
  sameButtons,
  unionOf,
  type ButtonSet,
  type DpadDirection,
} from '../touchPad';

export interface TouchControlsProps {
  /** Sends input only while a game is playing; held buttons are released when it stops. */
  enabled: boolean;
  /** `inline` sits in the page flow; `overlay` floats over the fullscreen video. */
  variant: 'inline' | 'overlay';
}

/** Reserved pointer id for keyboard and assistive activation. */
const KEY_POINTER = -1;
/** How long an assistive tap holds a button. */
const TAP_MS = 120;

type PadPointerEvent = ReactPointerEvent<HTMLElement>;
type PointerHandlers = Pick<
  HTMLAttributes<HTMLElement>,
  'onPointerDown' | 'onPointerMove' | 'onPointerUp' | 'onPointerCancel' | 'onLostPointerCapture'
>;

function vibrate(): void {
  try {
    navigator.vibrate?.(10);
  } catch {
    // Haptics are a bonus; some engines refuse without a direct gesture.
  }
}

const CONTROL_CLASS =
  'cursor-pointer outline-offset-2 transition-[color,filter,transform] duration-75';

const ARM_CLASS = cn(
  CONTROL_CLASS,
  'absolute flex items-center justify-center bg-gradient-to-b from-surface-bright to-surface-container-high text-on-surface-variant inset-shadow-xs inset-shadow-white/10',
  'data-active:from-primary data-active:to-primary-container data-active:text-on-primary',
);

const FACE_CLASS = cn(
  CONTROL_CLASS,
  'absolute flex h-[38%] w-[38%] items-center justify-center rounded-full bg-gradient-to-b font-bold text-[clamp(15px,4vw,18px)] shadow-lg shadow-black/40 inset-shadow-sm inset-shadow-black/30',
  'data-active:scale-95 data-active:brightness-110',
);

const PILL_CLASS = cn(
  CONTROL_CLASS,
  'h-7 rounded-full border border-white/10 bg-surface-container-highest px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-on-surface-variant inset-shadow-sm inset-shadow-black/40',
  'data-active:border-primary data-active:bg-primary data-active:text-on-primary',
);

/** The classic Super Famicom diamond: X on top, A right, B bottom, Y left. */
const FACE_BUTTONS: { button: PadButton; className: string }[] = [
  { button: 'x', className: 'left-[31%] top-0 from-primary to-primary-container text-on-primary' },
  {
    button: 'a',
    className: 'right-0 top-[31%] from-secondary to-secondary-container text-on-secondary',
  },
  {
    button: 'b',
    className: 'bottom-0 left-[31%] from-tertiary to-tertiary-container text-on-tertiary',
  },
  { button: 'y', className: 'left-0 top-[31%] from-favorite to-favorite-container text-on-favorite' },
];

/** One existing glyph, rotated: the icon subset stays untouched. */
const CHEVRON: Record<DpadDirection, string> = {
  right: '',
  down: 'rotate-90',
  left: 'rotate-180',
  up: '-rotate-90',
};

const CONTROL_LABEL: Record<PadButton, string> = {
  a: 'A',
  b: 'B',
  x: 'X',
  y: 'Y',
  l: 'L',
  r: 'R',
  start: 'Start',
  select: 'Select',
  up: 'Up',
  down: 'Down',
  left: 'Left',
  right: 'Right',
};

interface ControlProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  label: string;
  active: boolean;
  disabled: boolean;
  className: string;
  children: ReactNode;
}

/** A single pad control. Pointer flow is wired by the parent. */
function Control({ label, active, disabled, className, children, ...rest }: ControlProps) {
  return (
    <button
      type="button"
      aria-label={label}
      data-testid={`pad-${label.toLowerCase()}`}
      data-active={active ? '' : undefined}
      aria-disabled={disabled || undefined}
      className={className}
      {...rest}
    >
      {children}
    </button>
  );
}

export function TouchControls({ enabled, variant }: TouchControlsProps) {
  const [held] = useState(createHeldButtons);
  const pressed = useSyncExternalStore(held.subscribe, held.get);
  const pointers = useRef(new Map<number, ButtonSet>());

  /** The one place input is sent: diff the union of every finger against what is held. */
  const commit = useCallback(() => {
    const previous = held.get();
    const next = unionOf(pointers.current.values());
    if (sameButtons(previous, next)) return;
    for (const button of previous) if (!next.has(button)) emulatorService.pressUp(button);
    for (const button of next) if (!previous.has(button)) emulatorService.pressDown(button);
    held.set(next);
  }, [held]);

  const setPointer = useCallback(
    (id: number, buttons: ButtonSet) => {
      pointers.current.set(id, buttons);
      commit();
    },
    [commit],
  );

  const clearPointer = useCallback(
    (id: number) => {
      if (pointers.current.delete(id)) commit();
    },
    [commit],
  );

  const releaseAll = useCallback(() => {
    pointers.current.clear();
    commit();
  }, [commit]);

  const dpadAt = (event: PadPointerEvent): ButtonSet => {
    const rect = event.currentTarget.getBoundingClientRect();
    const directions = dpadDirections(
      event.clientX - rect.left - rect.width / 2,
      event.clientY - rect.top - rect.height / 2,
      rect.width * DPAD_DEAD_ZONE,
    );
    return directions.length > 0 ? new Set(directions) : only(null);
  };

  const buttonAt = (event: PadPointerEvent): ButtonSet => {
    // Down: the browser already hit-tested. Move: find what slid under the finger.
    const under =
      event.type === 'pointerdown'
        ? event.target
        : (document.elementFromPoint?.(event.clientX, event.clientY) ?? null);
    return only(padButtonFrom(under instanceof Element ? under : null, event.currentTarget));
  };

  /** Shared pointer flow: capture on down, re-resolve on move, release on up. */
  const trackPointer = (event: PadPointerEvent, resolve: () => ButtonSet) => {
    switch (event.type) {
      case 'pointerdown':
        // Consumed even while paused, so an inert pad never scrolls the page or
        // reaches the surface's fullscreen toggle.
        event.preventDefault();
        if (!enabled) return;
        try {
          event.currentTarget.setPointerCapture(event.pointerId);
        } catch {
          // The pointer was lifted before capture; nothing to track.
        }
        vibrate();
        setPointer(event.pointerId, resolve());
        break;
      case 'pointermove':
        if (pointers.current.has(event.pointerId)) setPointer(event.pointerId, resolve());
        break;
      default:
        // pointerup, pointercancel and lostpointercapture all end the touch.
        clearPointer(event.pointerId);
    }
  };

  const dpadHandlers: PointerHandlers = {
    onPointerDown: (event) => trackPointer(event, () => dpadAt(event)),
    onPointerMove: (event) => trackPointer(event, () => dpadAt(event)),
    onPointerUp: (event) => trackPointer(event, () => only(null)),
    onPointerCancel: (event) => trackPointer(event, () => only(null)),
    onLostPointerCapture: (event) => trackPointer(event, () => only(null)),
  };

  const buttonHandlers: PointerHandlers = {
    onPointerDown: (event) => trackPointer(event, () => buttonAt(event)),
    onPointerMove: (event) => trackPointer(event, () => buttonAt(event)),
    onPointerUp: (event) => trackPointer(event, () => only(null)),
    onPointerCancel: (event) => trackPointer(event, () => only(null)),
    onLostPointerCapture: (event) => trackPointer(event, () => only(null)),
  };

  // Keyboard: Enter and Space hold the button. Preventing the key defaults
  // also cancels the click the browser would fire on top.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, button: PadButton) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    if (!event.repeat && enabled) setPointer(KEY_POINTER, only(button));
  };

  const onKeyUp = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== ' ' && event.key !== 'Enter') return;
    event.preventDefault();
    clearPointer(KEY_POINTER);
  };

  // Assistive technology activates controls with a click that carries no
  // pointer or key detail; give it a short tap.
  const onClick = (event: ReactMouseEvent<HTMLButtonElement>, button: PadButton) => {
    if (event.detail !== 0 || !enabled) return;
    setPointer(KEY_POINTER, only(button));
    window.setTimeout(() => clearPointer(KEY_POINTER), TAP_MS);
  };

  const controlProps = (button: PadButton) => ({
    onKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => onKeyDown(event, button),
    onKeyUp,
    onClick: (event: ReactMouseEvent<HTMLButtonElement>) => onClick(event, button),
    active: pressed.has(button),
    disabled: !enabled,
    label: CONTROL_LABEL[button],
  });

  const pill = (button: PadButton) => (
    <Control
      key={button}
      {...controlProps(button)}
      {...buttonHandlers}
      data-pad-button={button}
      className={PILL_CLASS}
    >
      {CONTROL_LABEL[button]}
    </Control>
  );

  const arm = (direction: DpadDirection, className: string) => (
    <Control
      key={direction}
      {...controlProps(direction)}
      className={cn(ARM_CLASS, className)}
    >
      <span
        className={cn('material-symbols-outlined text-[22px]', CHEVRON[direction])}
        aria-hidden="true"
      >
        chevron_right
      </span>
    </Control>
  );

  const dpad = (
    <div
      role="group"
      aria-label="D-pad"
      data-testid="dpad"
      className="relative aspect-square w-[clamp(108px,31vw,136px)] touch-none"
      {...dpadHandlers}
    >
      {arm('up', 'left-1/3 top-0 h-1/3 w-1/3 rounded-t-xl')}
      {arm('left', 'left-0 top-1/3 h-1/3 w-1/3 rounded-l-xl')}
      <span
        aria-hidden="true"
        className="absolute left-1/3 top-1/3 flex h-1/3 w-1/3 items-center justify-center bg-surface-container-high"
      >
        <span className="h-1/2 w-1/2 rounded-full bg-surface-container-low inset-shadow-xs inset-shadow-black/40" />
      </span>
      {arm('right', 'left-2/3 top-1/3 h-1/3 w-1/3 rounded-r-xl')}
      {arm('down', 'left-1/3 top-2/3 h-1/3 w-1/3 rounded-b-xl')}
    </div>
  );

  const faceButtons = (
    <div
      role="group"
      aria-label="Face buttons"
      data-testid="face-buttons"
      className="relative aspect-square w-[clamp(116px,33vw,148px)] touch-none"
      {...buttonHandlers}
    >
      {FACE_BUTTONS.map(({ button, className }) => (
        <Control
          key={button}
          {...controlProps(button)}
          data-pad-button={button}
          className={cn(FACE_CLASS, className)}
        >
          {CONTROL_LABEL[button]}
        </Control>
      ))}
    </div>
  );

  // Lifecycle releases: pausing, leaving the player, losing focus, hiding the page.
  useEffect(() => {
    if (!enabled) releaseAll();
  }, [enabled, releaseAll]);

  useEffect(() => {
    window.addEventListener('blur', releaseAll);
    document.addEventListener('visibilitychange', releaseAll);
    return () => {
      window.removeEventListener('blur', releaseAll);
      document.removeEventListener('visibilitychange', releaseAll);
      releaseAll();
    };
  }, [releaseAll]);

  return (
    <div
      data-testid="touch-pad"
      className={cn(
        'touch-pad select-none touch-none [-webkit-touch-callout:none] [-webkit-tap-highlight-color:transparent] transition-opacity',
        !enabled && 'opacity-50',
        variant === 'overlay'
          ? 'pointer-events-none absolute inset-0 z-20 touch-auto'
          : 'border-t border-white/5 bg-surface-container-low/40 px-3 pb-4 pt-3',
      )}
      onDoubleClick={(event) => event.stopPropagation()}
      onContextMenu={(event) => event.preventDefault()}
    >
      {variant === 'overlay' ? (
        <>
          <div className="pointer-events-auto absolute bottom-3 left-3 flex flex-col items-start gap-2">
            {pill('l')}
            {dpad}
          </div>
          <div className="pointer-events-auto absolute left-3 top-3 flex gap-2">
            {pill('select')}
            {pill('start')}
          </div>
          <div className="pointer-events-auto absolute bottom-3 right-3 flex flex-col items-end gap-2">
            {pill('r')}
            {faceButtons}
          </div>
        </>
      ) : (
        <>
          <div className="flex items-center justify-between gap-2">
            {pill('l')}
            <div className="flex gap-2">
              {pill('select')}
              {pill('start')}
            </div>
            {pill('r')}
          </div>
          <div className="mt-3 flex items-end justify-between">
            {dpad}
            {faceButtons}
          </div>
        </>
      )}
    </div>
  );
}

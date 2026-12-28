# Proposal

## Why

The player only accepts keyboard and Gamepad API input, so on a phone — the
device most people carry — a game can be opened but not played. An on-screen
Super Famicom pad, shown where there is no physical controller, makes the
catalog playable on phones.

## What Changes

- Add an on-screen pad to the player: an 8-way D-pad that follows a rolling
  thumb, the four face buttons (Y, X, B, A) in the classic diamond, and L, R,
  Start and Select.
- Extend the emulator boundary with `pressDown` / `pressUp`. The Nostalgist
  implementation uses its programmatic button API, which resolves each
  button's live RetroArch keyboard bind, so the pad drives the same inputs as
  the documented keyboard mapping and follows any future rebind.
- Show the pad on phones only: touch-first devices whose smaller viewport
  dimension is 600 CSS pixels or less, in either orientation. Desktops and
  tablets keep the current layout and no pad markup.
- Keep the pad available in fullscreen by overlaying it on the corners of the
  video; inline it sits between the picture and the transport bar.
- Release every held button when playback stops, the pad unmounts, the window
  loses focus or the page is hidden, so a button can never stick in the core.
- Document touch controls in `docs/controllers.md`, the README and
  `AGENTS.md`, cover them with unit tests and a phone-profile e2e spec, and
  release as v0.10.0.

## Capabilities

### New Capabilities

- `player-input`: how the player accepts input on devices without a physical
  controller — when the on-screen pad is shown, how its controls map to the
  game, and how held input is kept consistent.

### Modified Capabilities

(none)

## Impact

- `src/features/console/services/emulator.ts`,
  `nostalgistEmulatorService.ts` — `pressDown` / `pressUp` on the boundary.
- `src/features/console/types.ts` — `PadButton` set.
- `src/lib/useMediaQuery.ts`, `src/features/console/hooks/usePhone.ts` — the
  phone media query.
- `src/features/console/touchPad.ts` — D-pad geometry and hit-testing helpers.
- `src/features/console/components/TouchControls.tsx` — the pad; mounted by
  `GameWindow.tsx` inline and inside the fullscreen surface.
- Tests: `TouchControls.test.tsx`, `touchPad.test.ts`, `usePhone.test.tsx`,
  a service forwarding test, and `e2e/touch-controls.spec.ts`.
- `docs/controllers.md`, `README.md`, `AGENTS.md`; `package.json` → 0.10.0.
- No dependency, schema, backend or deployment changes.

# Design

## Context

See `proposal.md` — Why. Relevant constraints:

- The UI never imports Nostalgist; everything goes through the
  `EmulatorService` boundary in
  `src/features/console/services/emulator.ts` (`AGENTS.md`, openspec
  `config.yaml`).
- Nostalgist 0.23 already ships a programmatic input API: `pressDown(button)`
  and `pressUp(button)` look up `input_player1_<button>` in the live
  `retroarch.cfg` inside the emulator filesystem, map it to a `KeyboardEvent`
  code and call Emscripten's registered key handlers directly. This bypasses
  the DOM event filtering Nostalgist installs for real events, so it works
  regardless of which element has focus.
- RetroArch's emscripten build maps touch to mouse input only; it has no
  virtual gamepad. The Gamepad API reads hardware and cannot be driven
  synthetically from page code.
- Icons are a generated Material Symbols subset gated by `npm run icons:check`
  in CI and in the release workflow.
- `GameWindow` already tracks `document.fullscreenElement`; the fullscreen
  element is the `player-surface` div, so anything shown in fullscreen has to
  live inside it. iOS Safari on iPhone does not support element fullscreen.
- jsdom has no `matchMedia` and does not evaluate media queries.

## Goals / Non-Goals

**Goals:**

- A pad that is playable, not just present: multi-touch, thumb rolling on the
  D-pad, slide-off cancellation, and no path to a stuck button.
- Zero change to desktop/tablet markup, layout or input.
- Input that follows the documented keyboard mapping automatically.

**Non-Goals:**

- Configurable, movable or resizable overlays.
- Touch mappings other than player 1, turbo, analog sticks or the Super Scope.
- A settings toggle to hide the pad, haptics settings, or tablets.
- Fixing element fullscreen on iPhone or changing the page layout on phones.

## Decisions

### D1 — Inject input through Nostalgist's `pressDown` / `pressUp`, behind the boundary

`EmulatorService` gains `pressDown(button)` and `pressUp(button)` typed over a
`PadButton` union (`a b x y l r start select up down left right`). The
Nostalgist service forwards to the emulator instance when one exists and
swallows errors so a touch can never take the player down.

Alternatives:

- *Dispatch synthetic `keydown` / `keyup` DOM events with hard-coded codes.*
  Duplicates the bind table from `docs/controllers.md`, drifts when binds
  change, and must reproduce Nostalgist's event filtering (it ignores key
  events from interactable targets).
- *Fake a gamepad through `navigator.getGamepads()`.* Depends on Emscripten's
  internal polling structure, triggers RetroArch auto-configuration, and
  breaks on core updates.

### D2 — Phone detection is one media query, read with `useSyncExternalStore`

`PHONE_MEDIA_QUERY = '(pointer: coarse) and (max-width: 600px),
(pointer: coarse) and (max-height: 600px)'`. The two branches cover portrait
(width) and landscape (height). A generic `useMediaQuery` hook in `src/lib`
subscribes to the `MediaQueryList` and returns the current match during
render, so the first paint is already correct and nothing is mounted on
other devices.

Alternatives:

- *CSS-only hiding (`hidden phone:flex` via a custom variant).* Leaves hidden
  markup and pointer handlers on desktop and cannot be asserted in jsdom.
- *Width-only breakpoint.* Hides the pad in landscape on the phones it is
  meant for.
- *User-agent sniffing.* Fragile, and wrong for tablets in split view.

`pointer: coarse` is the primary pointer, so touch laptops with a trackpad
stay excluded. Tablets are excluded by the 600 px smaller dimension (an iPad
mini is 744 px); a tablet in split view is phone-sized and gets the pad.

### D3 — Pointer Events with per-pointer state; geometry for the D-pad, hit-testing for buttons

The pad keeps a `Map<pointerId, Set<PadButton>>`. Every pointer event replaces
that pointer's set and commits the union: buttons that left the union get
`pressUp`, buttons that joined it get `pressDown`, and React state mirrors the
union for the pressed styling. This makes multi-touch and partial releases
fall out of the same code path.

- D-pad: the direction set is computed from the pointer's offset to the pad
  centre. A dead zone of 14 % of the pad size avoids jitter at the pivot.
  Horizontal is engaged when `|dy| ≤ √3·|dx|` (within 60° of the x axis) and
  vertical when `|dx| ≤ √3·|dy|`, which yields 60° cardinal sectors and 30°
  diagonal sectors — diagonals need a deliberate corner press.
- Face, shoulder and menu buttons: `document.elementFromPoint` plus
  `closest('[data-pad-button]')` on every pointer event. Sliding off resolves
  to no button, which is the slide-off cancel; sliding between face buttons
  rolls the press.

`touch-action: none`, `user-select: none`, `-webkit-touch-callout: none` and
`preventDefault()` on `pointerdown` stop scrolling, zooming, text selection
and compatibility mouse events. The pad stops `dblclick` so the surface's
fullscreen toggle cannot fire under a thumb.

### D4 — Releases are centralised and triggered by lifecycle, not by the user

`commit()` is the only place that sends input. Releases are always allowed;
presses are gated on `enabled` (game playing). Effects call `releaseAll()`
when `enabled` turns false, on unmount, on `window.blur` and on
`document.visibilitychange` to hidden. Nostalgist's key state lives in the
emulator instance, so `destroy()` clears it as well.

### D5 — Inline band normally, overlay inside the fullscreen element

`GameWindow` renders `TouchControls` between the surface and the transport bar.
While `document.fullscreenElement` is set it instead renders the overlay
variant inside the surface: D-pad and L bottom-left, face cluster and R
bottom-right, Start/Select top-left under the status cluster. Conditional
rendering avoids hidden duplicate markup and unmounting releases held input.

### D6 — Super Famicom styling from theme tokens, no new icon glyphs

Face buttons use the palette the theme documents — X `primary` (blue), A
`secondary` (red), B `tertiary` (yellow), Y `favorite` (green) — with the
matching `on-*` label colours. The D-pad is a 3×3 cross; its chevrons are the
existing `chevron_right` glyph rotated, so the icon subset and the
`icons:check` gate are untouched. Sizes use `clamp()` tied to the viewport
width so a 320 px phone still fits D-pad, shoulders and Start/Select.

## Risks / Trade-offs

- [Nostalgist's API reads the config file on each call] → It caches by config
  mtime; calls are pointer-event frequency only. Errors are caught in the
  service.
- [A button bound to `nul` is a silent no-op] → The documented defaults bind
  every SNES button; the docs note the dependency.
- [Thumb rolling produces unintended diagonals] → 60° cardinal sectors keep
  slight off-axis presses on one axis.
- [iPhone cannot enter element fullscreen] → The inline band is the primary
  experience there; the overlay is a bonus for Android/iPadOS.
- [Mobile emulation in e2e is Chromium-only] → The e2e asserts visibility and
  pointer wiring on a phone profile; real-device feel is verified manually.
- [Layout cost on the narrowest phones] → `clamp()` sizes and a 320 px check in
  the e2e viewport.

## Migration Plan

No data or schema migration. Bump `package.json` to 0.10.0, push to `main`
(CI runs unit, build and e2e), then push the `v0.10.0` tag; the release
workflow publishes the image and Flux rolls it out. Rollback is the previous
tag's image.

# Tasks

## 1. Input boundary

- [x] 1.1 Add the `PadButton` union to `src/features/console/types.ts` and `pressDown` / `pressUp` to `EmulatorService`; implement them in `NostalgistEmulatorService` by forwarding to the emulator when one is running and swallowing errors; verify a service test proves forwarding, the no-op without an emulator and that a throwing emulator does not raise
- [x] 1.2 Verify `npm run typecheck` passes with the new interface

## 2. Phone detection

- [x] 2.1 Add `src/lib/useMediaQuery.ts` with a `useSyncExternalStore` hook over a media query string and verify a unit test covers initial match, change events, and a missing `matchMedia`
- [x] 2.2 Add `src/features/console/hooks/usePhone.ts` exposing `usePhone()` over `PHONE_MEDIA_QUERY` and verify a unit test shows portrait and landscape phones match while desktop, tablet and fine-pointer viewports do not

## 3. Pad component

- [x] 3.1 Add `src/features/console/touchPad.ts` with the D-pad direction maths (60° cardinal sectors, 30° diagonals, 14 % dead zone) and the `elementFromPoint` hit test; verify a unit test pins right, down, the four diagonals, a near-axis press that stays on one axis, the dead zone and a miss outside the cluster
- [x] 3.2 Add `src/features/console/components/TouchControls.tsx` with per-pointer state, the union commit, releases on disable/unmount/blur/visibility change, `touch-action: none`, `dblclick` suppression and labeled buttons with Enter/Space and assistive activation; verify `TouchControls.test.tsx` covers hold/release, D-pad roll, diagonal, two fingers, slide-off cancel, pause release and no input while paused

## 4. Player integration

- [x] 4.1 Mount `TouchControls` in `GameWindow` between the surface and the transport bar when `usePhone()` matches, and inside the surface as the overlay while fullscreen; verify `GameWindow.test.tsx` shows the pad inline on a phone, not on a desktop, and inside the player surface after a `fullscreenchange`

## 5. Documentation and e2e

- [x] 5.1 Add a "Touch controls" section to `docs/controllers.md`, mention touch in the README feature list, and note the pad in the `AGENTS.md` emulator boundary; verify `npm run icons:check` still passes with the rotated `chevron_right` glyph
- [ ] 5.2 Add `e2e/touch-controls.spec.ts` on a phone device profile that plays the demo, asserts the pad is visible, holds D-pad and face controls with real touch events and asserts the pressed state and that the page does not scroll; extend `e2e/player.spec.ts` to assert no pad on desktop; verify the e2e job passes on CI

## 6. Release

- [x] 6.1 Bump `package.json` and `package-lock.json` to 0.10.0 and verify `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build` pass
- [ ] 6.2 Commit, push `main`, wait for the CI workflow to be green, push the `v0.10.0` tag, and verify the release workflow publishes the image and the live site serves the new build

## Workflow follow-up

- Archive the change after review with `/opsx-archive add-touch-controls` and verify `openspec/specs/player-input/spec.md` contains the added requirements.

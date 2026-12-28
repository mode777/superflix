# Spec Delta

## Purpose

Defines how the player accepts input on devices without a physical controller: when the on-screen Super Famicom pad is shown, how its controls drive the game, and how held input is kept consistent with the emulator.

## ADDED Requirements

### Requirement: On-screen pad is shown on phones only

The player SHALL render an on-screen pad — a D-pad, the Y, X, B and A face buttons, and L, R, Start and Select — only when the primary pointer is touch and the viewport's smaller dimension is 600 CSS pixels or less. On any other device the pad SHALL NOT be rendered and the layout SHALL be unchanged.

#### Scenario: Phone in portrait

- **WHEN** the player is opened on a touch device with a 390×844 viewport
- **THEN** the pad is visible between the game picture and the transport controls

#### Scenario: Phone in landscape

- **WHEN** the same device is rotated to 844×390
- **THEN** the pad remains available, because the viewport height is still 600 pixels or less

#### Scenario: Desktop

- **WHEN** the player is opened with a mouse as the primary pointer, even in a narrow window
- **THEN** no pad is rendered

#### Scenario: Tablet

- **WHEN** the player is opened on a touch device with a 1024×768 viewport
- **THEN** no pad is rendered

### Requirement: Pad controls drive the game

While a game is playing, touching a pad control SHALL hold the matching player 1 button and lifting the finger SHALL release it, so the game reacts exactly as it does to the keyboard mapping. The pad SHALL NOT send input while the game is not playing.

#### Scenario: Hold a face button

- **WHEN** the user touches A and keeps the finger down
- **THEN** A is held until the finger is lifted, at which point it is released

#### Scenario: Shoulder and menu buttons

- **WHEN** the user touches L, R, Start or Select
- **THEN** the same-named button is held for the duration of the touch

#### Scenario: Paused game

- **WHEN** the game is paused and the user touches a pad control
- **THEN** no input is sent and the control is shown as inactive

### Requirement: D-pad follows the thumb

Touching the D-pad SHALL engage the direction under the finger and SHALL let a held finger roll to another direction without lifting. Each cardinal direction SHALL own a 60° sector around its axis, the two adjacent directions SHALL both be engaged in the 30° sectors between them, and the centre of the pad SHALL be a dead zone.

#### Scenario: Roll from right to down

- **WHEN** the user touches the right arm and slides the finger to the bottom arm without lifting
- **THEN** right is released and down is held as the finger crosses into the down sector

#### Scenario: Diagonal corner

- **WHEN** the finger is held in the bottom-right corner of the cross
- **THEN** right and down are both held

#### Scenario: Centre dead zone

- **WHEN** the finger is within the centre of the pad
- **THEN** no direction is held

### Requirement: Fingers are tracked independently

Each finger on the pad SHALL be tracked independently, so the D-pad and a face button can be held at the same time and each finger only releases what it holds. Sliding a finger off a face button, shoulder or menu button SHALL release it.

#### Scenario: Run and jump

- **WHEN** one finger holds right on the D-pad and another touches B
- **THEN** both right and B are held, and lifting the D-pad finger leaves B held

#### Scenario: Slide off to cancel

- **WHEN** a finger holding A slides off the button before lifting
- **THEN** A is released when the finger leaves the button

### Requirement: Held input is released when control stops

The pad SHALL release every held button when the game stops playing, when the pad is removed from the page, when the window loses focus and when the page becomes hidden. No button SHALL remain held in the emulator after any of these events.

#### Scenario: Pause while holding a direction

- **WHEN** the game is paused while right is held
- **THEN** right is released and stays released after the game resumes

#### Scenario: Leaving the player

- **WHEN** the user navigates away while a button is held
- **THEN** the button is released before the pad is removed

### Requirement: Pad touches do not scroll, zoom or toggle fullscreen

Touching and sliding on the pad SHALL NOT scroll or zoom the page, select text, or trigger the double-click fullscreen toggle of the game surface.

#### Scenario: Sliding the D-pad at the page edge

- **WHEN** the user rolls a finger across the D-pad while the page is scrolled to the pad
- **THEN** the page does not scroll or zoom and fullscreen is not toggled

### Requirement: Fullscreen keeps the pad available

When the player enters fullscreen on a phone, the pad SHALL overlay the video in the corners of the screen so the game remains controllable without leaving fullscreen, and it SHALL return to its inline position when fullscreen ends.

#### Scenario: Fullscreen on a phone

- **WHEN** the user taps the fullscreen button on a phone that supports element fullscreen
- **THEN** the pad is drawn over the video with the D-pad and L at the bottom left and the face buttons and R at the bottom right

### Requirement: Pad controls are labeled and keyboard-operable

Every pad control SHALL expose an accessible name naming the button, and SHALL be operable with Enter and Space so assistive technology can activate it.

#### Scenario: Screen reader activation

- **WHEN** assistive technology activates the Start control
- **THEN** Start is briefly pressed and released

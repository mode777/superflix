import { beforeEach, describe, expect, it, vi } from 'vitest';

const h = vi.hoisted(() => {
  const pressDown = vi.fn();
  const pressUp = vi.fn();
  const emulator = {
    getStatus: vi.fn((): 'initial' | 'paused' | 'running' | 'terminated' => 'initial'),
    start: vi.fn(async () => {}),
    resume: vi.fn(),
    pause: vi.fn(),
    restart: vi.fn(),
    exit: vi.fn(),
    pressDown,
    pressUp,
  };
  const launch = vi.fn(async (_options: unknown) => emulator);
  return { pressDown, pressUp, emulator, launch };
});

vi.mock('nostalgist', () => ({
  Nostalgist: {
    configure: vi.fn(),
    launch: h.launch,
  },
}));

const { NostalgistEmulatorService } = await import('./nostalgistEmulatorService');

async function boot() {
  const service = new NostalgistEmulatorService();
  await service.attachCanvas(document.createElement('canvas'));
  await service.loadRom(new Uint8Array([0x00]), { gameId: 'game1', fileName: 'game.sfc' });
  return service;
}

beforeEach(() => {
  vi.clearAllMocks();
  h.emulator.getStatus.mockReturnValue('initial');
});

describe('NostalgistEmulatorService pad input', () => {
  it('forwards presses and releases for every pad button', async () => {
    const service = await boot();
    const buttons = [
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

    for (const button of buttons) {
      service.pressDown(button);
      service.pressUp(button);
    }

    expect(h.pressDown.mock.calls.map(([button]) => button)).toEqual(buttons);
    expect(h.pressUp.mock.calls.map(([button]) => button)).toEqual(buttons);
  });

  it('is a no-op before a ROM is loaded', () => {
    const service = new NostalgistEmulatorService();

    expect(() => {
      service.pressDown('a');
      service.pressUp('a');
    }).not.toThrow();
    expect(h.pressDown).not.toHaveBeenCalled();
    expect(h.pressUp).not.toHaveBeenCalled();
  });

  it('swallows errors from the emulator', async () => {
    const service = await boot();
    h.pressDown.mockImplementation(() => {
      throw new Error('exited');
    });
    h.pressUp.mockImplementation(() => {
      throw new Error('exited');
    });

    expect(() => {
      service.pressDown('start');
      service.pressUp('start');
    }).not.toThrow();
  });
});

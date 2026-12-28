import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from './useMediaQuery';

type Listener = () => void;

let listeners: Listener[];

function mediaList(matches: boolean): Omit<MediaQueryList, 'media'> {
  return {
    matches,
    addEventListener: vi.fn((_type: string, listener: Listener) => {
      listeners.push(listener);
    }),
    removeEventListener: vi.fn(),
  } as unknown as Omit<MediaQueryList, 'media'>;
}

function mockMatchMedia(matches: boolean) {
  listeners = [];
  vi.stubGlobal('matchMedia', vi.fn((query: string) => ({ media: query, ...mediaList(matches) })));
}

function Probe({ query }: { query: string }) {
  return <output data-testid="result">{String(useMediaQuery(query))}</output>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('useMediaQuery', () => {
  it('reports the current match on the first render', () => {
    mockMatchMedia(true);
    render(<Probe query="(pointer: coarse)" />);
    expect(screen.getByTestId('result')).toHaveTextContent('true');
    expect(window.matchMedia).toHaveBeenCalledWith('(pointer: coarse)');
  });

  it('re-renders when the query result changes', () => {
    mockMatchMedia(false);
    render(<Probe query="(orientation: landscape)" />);
    expect(screen.getByTestId('result')).toHaveTextContent('false');

    // The browser evaluates the same query again on change.
    vi.mocked(window.matchMedia).mockImplementation((query) => ({ media: query, ...mediaList(true) } as MediaQueryList));
    act(() => listeners.at(-1)?.());

    expect(screen.getByTestId('result')).toHaveTextContent('true');
  });

  it('is false where matchMedia does not exist', () => {
    vi.stubGlobal('matchMedia', undefined);
    render(<Probe query="(pointer: coarse)" />);
    expect(screen.getByTestId('result')).toHaveTextContent('false');
  });
});

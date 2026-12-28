import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PHONE_MEDIA_QUERY, usePhone } from './usePhone';

function mockPhone(matches: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      media: query,
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })),
  );
}

function Probe() {
  return <output data-testid="result">{String(usePhone())}</output>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('usePhone', () => {
  it('renders the pad on a phone', () => {
    mockPhone(true);
    render(<Probe />);
    expect(screen.getByTestId('result')).toHaveTextContent('true');
  });

  it('does not render the pad on desktops or tablets', () => {
    mockPhone(false);
    render(<Probe />);
    expect(screen.getByTestId('result')).toHaveTextContent('false');
  });

  it('asks for touch-first screens that are small in either dimension', () => {
    mockPhone(true);
    render(<Probe />);

    const query = vi.mocked(window.matchMedia).mock.calls.at(-1)?.[0] ?? '';
    const branches = query.split(',').map((branch) => branch.trim());
    expect(query).toBe(PHONE_MEDIA_QUERY);
    // Portrait: limited by width. Landscape: limited by height.
    expect(branches).toHaveLength(2);
    expect(branches[0]).toBe('(pointer: coarse) and (max-width: 600px)');
    expect(branches[1]).toBe('(pointer: coarse) and (max-height: 600px)');
  });
});

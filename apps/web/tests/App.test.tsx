import { describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from '../src/App';
import type { IfscRepository } from '../src/lib/repository';
import { createIfscRepository } from '../src/lib/repository';
import { NotFoundError, type BankDetails } from '@ifsc/shared';

const bank: BankDetails = {
  ifsc: 'HDFC0000001',
  bank: 'HDFC Bank',
  branch: 'Mumbai Main',
  address: '1 Main Road',
  city: 'Mumbai',
  state: 'Maharashtra',
  district: 'Mumbai',
  contact: '1234',
  micr: '400240002',
  rtgs: true,
  neft: true,
  imps: true,
  upi: false,
  swift: 'HDFCINBB',
  centre: 'Mumbai',
};

function fakeRepository(overrides?: Partial<IfscRepository>): IfscRepository {
  return {
    lookup: vi.fn(async () => ({ data: bank, source: 'gateway' as const })),
    ...overrides,
  };
}

describe('<App />', () => {
  it('shows the heading and search form', () => {
    render(<App repository={fakeRepository()} />);
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Find any bank branch');
    expect(screen.getByLabelText('IFSC code')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Search' })).toBeInTheDocument();
  });

  it('shows instant feedback for a malformed code and does not search', async () => {
    const user = userEvent.setup();
    const repo = fakeRepository();
    render(<App repository={repo} />);

    const input = screen.getByLabelText('IFSC code');
    await user.type(input, 'HDFC1000001');

    expect(await screen.findByText(/IFSC format/)).toBeInTheDocument();
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(repo.lookup).not.toHaveBeenCalled();
  });

  it('searches automatically when an 11-character code is complete', async () => {
    const user = userEvent.setup();
    const repo = fakeRepository();
    render(<App repository={repo} />);

    await user.type(screen.getByLabelText('IFSC code'), 'hdfc0000001');

    expect(await screen.findByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument();
    expect(screen.getByText('Mumbai Main · Mumbai · Maharashtra')).toBeInTheDocument();
    expect(screen.getByText('400240002')).toBeInTheDocument();
    expect(repo.lookup).toHaveBeenCalledWith('HDFC0000001', expect.anything());
    expect(window.location.search).toBe('?q=HDFC0000001');
  });

  it('cleans pasted codes that contain spaces or lowercase letters', async () => {
    const user = userEvent.setup();
    const repo = fakeRepository();
    render(<App repository={repo} />);

    const input = screen.getByLabelText('IFSC code');
    await user.click(input);
    await user.paste('  hdfc 0000001  ');

    expect(input).toHaveValue('HDFC0000001');
    expect(await screen.findByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument();
    expect(repo.lookup).toHaveBeenCalledWith('HDFC0000001', expect.anything());
  });

  it('searches when the user submits with the button', async () => {
    const user = userEvent.setup();
    const repo = fakeRepository();
    render(<App repository={repo} />);

    await user.type(screen.getByLabelText('IFSC code'), 'sbin0000001');
    await user.click(screen.getByRole('button', { name: 'Search' }));

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument();
    });
  });

  it('shows a helpful message when the code is not found', async () => {
    const user = userEvent.setup();
    const repo = fakeRepository({
      lookup: vi.fn(async () => {
        throw new NotFoundError('missing');
      }),
    });
    render(<App repository={repo} />);

    await user.type(screen.getByLabelText('IFSC code'), 'HDFC0000001');

    expect(
      await screen.findByRole('heading', { name: 'Could not load details' }),
    ).toBeInTheDocument();
    expect(screen.getAllByText(/No bank branch was found/).length).toBeGreaterThan(0);
  });

  it('falls back to the public Razorpay API through the default repository', async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            IFSC: 'HDFC0000001',
            BANK: 'HDFC Bank',
            BRANCH: 'Mumbai Main',
            CITY: 'Mumbai',
            STATE: 'Maharashtra',
            MICR: '400240002',
            RTGS: true,
            NEFT: true,
            IMPS: true,
            UPI: false,
          }),
          { status: 200, headers: { 'content-type': 'application/json' } },
        ),
    );
    const originalFetch = globalThis.fetch;
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    try {
      const repository = createIfscRepository({ gatewayUrl: '', fetchImpl: fetchMock });
      render(<App repository={repository} />);

      await user.type(screen.getByLabelText('IFSC code'), 'HDFC0000001');
      expect(await screen.findByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument();
      expect(screen.getByText(/Source: Razorpay IFSC API/)).toBeInTheDocument();
      expect(fetchMock).toHaveBeenCalledWith(
        'https://ifsc.razorpay.com/HDFC0000001',
        expect.anything(),
      );
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('runs a lookup from the ?q= query parameter', async () => {
    window.history.replaceState(null, '', '/?q=HDFC0000001');
    const repo = fakeRepository();
    render(<App repository={repo} />);

    expect(await screen.findByRole('heading', { name: 'HDFC Bank' })).toBeInTheDocument();
    expect(repo.lookup).toHaveBeenCalledWith('HDFC0000001', expect.anything());
  });

  it('adds a searched code to the recent list', async () => {
    const user = userEvent.setup();
    render(<App repository={fakeRepository()} />);

    await user.type(screen.getByLabelText('IFSC code'), 'HDFC0000001');
    await screen.findByRole('heading', { name: 'HDFC Bank' });

    // One button is the example chip and one is the new recent chip.
    expect(screen.getAllByRole('button', { name: 'HDFC0000001' })).toHaveLength(2);
    expect(JSON.parse(window.localStorage.getItem('ifsc.recent.v1') ?? '[]')).toEqual([
      'HDFC0000001',
    ]);
  });
});

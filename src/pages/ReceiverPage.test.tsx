import { render, screen } from '@testing-library/react';
import ReceiverPage from './ReceiverPage';
import type { ConnectionState } from '../types/transfer';

// Mock react-router
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return {
    ...actual,
    useParams: vi.fn().mockReturnValue({ peerId: 'test123' }),
    useNavigate: vi.fn().mockReturnValue(vi.fn()),
  };
});

// Mock usePeer
vi.mock('../hooks/usePeer', () => ({
  usePeer: vi.fn().mockReturnValue({
    state: { status: 'awaiting_peer', peerId: 'test123' } as ConnectionState,
    retry: vi.fn(),
    peerId: 'test123',
  }),
}));

// Mock QRScanner
vi.mock('../components/receiver/QRScanner', () => ({
  QRScanner: ({ onScan }: { onScan: (id: string) => void }) => (
    <div data-testid="qr-scanner" onClick={() => onScan('scanned-id')} />
  ),
}));

describe('ReceiverPage', () => {
  it('renders ConnectionStatus when peerId is in URL', () => {
    render(<ReceiverPage />);
    // ConnectionStatus should render for awaiting_peer state
    expect(screen.getByText(/waiting for connection/i)).toBeInTheDocument();
  });

  it('calls usePeer with receiver mode and peerId from URL', async () => {
    const { usePeer } = vi.mocked(await import('../hooks/usePeer'));
    render(<ReceiverPage />);
    expect(usePeer).toHaveBeenCalledWith('receiver', 'test123');
  });
});

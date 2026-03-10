import { render, screen } from '@testing-library/react';
import SenderPage from './SenderPage';
import type { ConnectionState, TransferState } from '../types/transfer';

// Mock react-router
vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return {
    ...actual,
    useNavigate: vi.fn().mockReturnValue(vi.fn()),
    useLocation: vi.fn().mockReturnValue({ pathname: '/' }),
  };
});

// Mock usePeer
vi.mock('../hooks/usePeer', () => ({
  usePeer: vi.fn().mockReturnValue({
    state: { status: 'idle' } as ConnectionState,
    retry: vi.fn(),
    peerId: null,
    connection: null,
  }),
}));

// Mock useFileTransfer
vi.mock('../hooks/useFileTransfer', () => ({
  useFileTransfer: vi.fn().mockReturnValue({
    state: { status: 'idle' } as TransferState,
    selectFiles: vi.fn(),
    sendFiles: vi.fn(),
    resetTransfer: vi.fn(),
    acceptTransfer: vi.fn(),
    declineTransfer: vi.fn(),
  }),
}));

// Mock buildShareUrl
vi.mock('../lib/peer', () => ({
  buildShareUrl: vi.fn().mockReturnValue('http://localhost/#/receive/test-peer'),
}));

// Mock child components
vi.mock('../components/sender/QRDisplay', () => ({
  QRDisplay: () => <div data-testid="qr-display" />,
}));
vi.mock('../components/sender/FileDropzone', () => ({
  FileDropzone: () => <div data-testid="file-dropzone" />,
}));
vi.mock('../components/sender/TransferProgress', () => ({
  TransferProgress: () => <div data-testid="transfer-progress" />,
}));
vi.mock('../components/shared/ConnectionStatus', () => ({
  ConnectionStatus: () => <div data-testid="connection-status" />,
}));
vi.mock('../components/shared/ErrorBanner', () => ({
  ErrorBanner: () => <div data-testid="error-banner" />,
}));
vi.mock('../components/shared/TabBar', () => ({
  TabBar: () => <div data-testid="tab-bar" />,
}));

describe('SenderPage', () => {
  async function setMocks({
    peerStatus,
    peerId,
    transferStatus,
  }: {
    peerStatus: ConnectionState['status'];
    peerId?: string | null;
    transferStatus?: TransferState['status'];
  }) {
    const { usePeer } = await import('../hooks/usePeer');
    const { useFileTransfer } = await import('../hooks/useFileTransfer');

    vi.mocked(usePeer).mockReturnValue({
      state: { status: peerStatus } as ConnectionState,
      retry: vi.fn(),
      peerId: peerId ?? null,
      connection: null,
    });

    vi.mocked(useFileTransfer).mockReturnValue({
      state: { status: transferStatus ?? 'idle' } as TransferState,
      selectFiles: vi.fn(),
      sendFiles: vi.fn(),
      resetTransfer: vi.fn(),
      acceptTransfer: vi.fn(),
      declineTransfer: vi.fn(),
    });
  }

  it('renders QRDisplay when status is awaiting_peer and shareUrl exists', async () => {
    await setMocks({ peerStatus: 'awaiting_peer', peerId: 'test-peer' });
    render(<SenderPage />);
    expect(screen.getByTestId('qr-display')).toBeInTheDocument();
  });

  it('renders FileDropzone when status is connected and transferState.status is idle', async () => {
    await setMocks({ peerStatus: 'connected', peerId: 'test-peer', transferStatus: 'idle' });
    render(<SenderPage />);
    expect(screen.getByTestId('file-dropzone')).toBeInTheDocument();
  });

  it('renders TransferProgress when status is connected and transferState.status is transferring', async () => {
    await setMocks({ peerStatus: 'connected', peerId: 'test-peer', transferStatus: 'transferring' });
    render(<SenderPage />);
    expect(screen.getByTestId('transfer-progress')).toBeInTheDocument();
  });
});

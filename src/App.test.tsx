import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import SenderPage from './pages/SenderPage';
import ReceiverPage from './pages/ReceiverPage';

// Mock usePeer to avoid real PeerJS network calls in tests
vi.mock('./hooks/usePeer', () => ({
  usePeer: vi.fn().mockReturnValue({
    state: { status: 'idle' },
    retry: vi.fn(),
    peerId: null,
  }),
}));

// Mock QRScanner since it requires camera access
vi.mock('./components/receiver/QRScanner', () => ({
  QRScanner: ({ onScan }: { onScan: (id: string) => void }) => (
    <div data-testid="qr-scanner" onClick={() => onScan('scanned-id')} />
  ),
}));

const routes = [
  { path: '/', element: <SenderPage /> },
  { path: '/receive/:peerId', element: <ReceiverPage /> },
];

describe('App routing', () => {
  it('renders SenderPage at route /', () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<RouterProvider router={router} />);
    // App title "Drop" and generating connection spinner visible on sender idle state
    expect(screen.getByText(/drop/i)).toBeInTheDocument();
  });

  it('renders ReceiverPage at route /receive/abc123', () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/receive/abc123'] });
    render(<RouterProvider router={router} />);
    // App title "Drop" visible on receiver page
    expect(screen.getByText(/drop/i)).toBeInTheDocument();
  });
});

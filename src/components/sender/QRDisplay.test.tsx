import { render, screen, act, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QRDisplay } from './QRDisplay';

// Mock qrcode.react to render a testable div
vi.mock('qrcode.react', () => ({
  QRCodeSVG: ({ value, size }: { value: string; size: number }) => (
    <div data-testid="qr-code" data-value={value} data-size={size} />
  ),
}));

describe('QRDisplay', () => {
  const shareUrl = 'http://localhost:3000/#/receive/test-peer-id';

  it('renders QRCodeSVG with the shareUrl as value', () => {
    render(<QRDisplay shareUrl={shareUrl} />);
    const qr = screen.getByTestId('qr-code');
    expect(qr).toBeInTheDocument();
    expect(qr).toHaveAttribute('data-value', shareUrl);
  });

  it('renders QRCodeSVG with size 240', () => {
    render(<QRDisplay shareUrl={shareUrl} />);
    const qr = screen.getByTestId('qr-code');
    expect(qr).toHaveAttribute('data-size', '240');
  });

  it('renders a Copy Link button', () => {
    render(<QRDisplay shareUrl={shareUrl} />);
    expect(screen.getByRole('button', { name: /copy link/i })).toBeInTheDocument();
  });

  it('calls navigator.clipboard.writeText with shareUrl when Copy Link is clicked', async () => {
    render(<QRDisplay shareUrl={shareUrl} />);
    const button = screen.getByRole('button', { name: /copy link/i });
    await userEvent.click(button);
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(shareUrl);
  });

  it('shows "Copied!" text after clicking the copy button', async () => {
    render(<QRDisplay shareUrl={shareUrl} />);
    const button = screen.getByRole('button', { name: /copy link/i });
    await userEvent.click(button);
    expect(screen.getByText(/copied!/i)).toBeInTheDocument();
  });

  it('reverts back to "Copy Link" text after 2 seconds', async () => {
    vi.useFakeTimers();
    render(<QRDisplay shareUrl={shareUrl} />);
    const button = screen.getByRole('button', { name: /copy link/i });
    // Use fireEvent to avoid userEvent.setup() conflicting with existing clipboard mock
    await act(async () => {
      fireEvent.click(button);
    });
    expect(screen.getByText(/copied!/i)).toBeInTheDocument();
    await act(async () => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByRole('button', { name: /copy link/i })).toBeInTheDocument();
    vi.useRealTimers();
  });
});

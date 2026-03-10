import { render, screen, fireEvent } from '@testing-library/react';
import { TabBar } from './TabBar';

const { mockNavigate } = vi.hoisted(() => {
  return { mockNavigate: vi.fn() };
});

vi.mock('react-router', async (importOriginal) => {
  const actual = await importOriginal<typeof import('react-router')>();
  return {
    ...actual,
    useNavigate: vi.fn().mockReturnValue(mockNavigate),
    useLocation: vi.fn().mockReturnValue({ pathname: '/' }),
  };
});

describe('TabBar', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
  });

  it('renders Send and Receive buttons', () => {
    render(<TabBar />);
    expect(screen.getByRole('tab', { name: /send/i })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: /receive/i })).toBeInTheDocument();
  });

  it('has role="tablist" on container', () => {
    render(<TabBar />);
    expect(screen.getByRole('tablist')).toBeInTheDocument();
  });

  it('Send tab is active when pathname="/"', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    expect(screen.getByRole('tab', { name: /send/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /receive/i })).toHaveAttribute('aria-selected', 'false');
  });

  it('Receive tab is active when pathname="/receive"', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/receive' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    expect(screen.getByRole('tab', { name: /receive/i })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: /send/i })).toHaveAttribute('aria-selected', 'false');
  });

  it('clicking Receive calls navigate("/receive")', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    fireEvent.click(screen.getByRole('tab', { name: /receive/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/receive');
  });

  it('clicking Send calls navigate("/")', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/receive' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    fireEvent.click(screen.getByRole('tab', { name: /send/i }));
    expect(mockNavigate).toHaveBeenCalledWith('/');
  });

  it('active tab has bg-indigo-600 class', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    const sendTab = screen.getByRole('tab', { name: /send/i });
    expect(sendTab.className).toContain('bg-indigo-600');
  });

  it('inactive tab has text-gray-400 class', async () => {
    const { useLocation } = await import('react-router');
    vi.mocked(useLocation).mockReturnValue({ pathname: '/' } as ReturnType<typeof useLocation>);
    render(<TabBar />);
    const receiveTab = screen.getByRole('tab', { name: /receive/i });
    expect(receiveTab.className).toContain('text-gray-400');
  });
});

import { renderHook, act } from '@testing-library/react';
import { usePeer } from './usePeer';

// Use vi.hoisted so that the mock classes are available when vi.mock is hoisted
const { MockPeer, MockDataConnection, mockPeerInstances } = vi.hoisted(() => {
  const mockPeerInstances: MockPeer[] = [];

  class MockDataConnection {
    peer: string;
    private handlers: Record<string, ((...args: unknown[]) => void)[]> = {};

    constructor(peerId: string) {
      this.peer = peerId;
    }

    on(event: string, handler: (...args: unknown[]) => void) {
      if (!this.handlers[event]) {
        this.handlers[event] = [];
      }
      this.handlers[event].push(handler);
      return this;
    }

    emit(event: string, ...args: unknown[]) {
      const handlers = this.handlers[event] || [];
      handlers.forEach((h) => h(...args));
    }
  }

  class MockPeer {
    private handlers: Record<string, ((...args: unknown[]) => void)[]> = {};
    destroyed = false;

    constructor() {
      mockPeerInstances.push(this);
    }

    on(event: string, handler: (...args: unknown[]) => void) {
      if (!this.handlers[event]) {
        this.handlers[event] = [];
      }
      this.handlers[event].push(handler);
      return this;
    }

    emit(event: string, ...args: unknown[]) {
      const handlers = this.handlers[event] || [];
      handlers.forEach((h) => h(...args));
    }

    connect(targetId: string) {
      const conn = new MockDataConnection(targetId);
      return conn;
    }

    destroy() {
      this.destroyed = true;
    }

    reconnect() {
      // no-op for tests
    }
  }

  return { MockPeer, MockDataConnection, mockPeerInstances };
});

vi.mock('peerjs', () => ({
  Peer: MockPeer,
}));

beforeEach(() => {
  mockPeerInstances.length = 0;
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('usePeer - sender mode', () => {
  it('starts in idle state', () => {
    const { result } = renderHook(() => usePeer('sender'));
    expect(result.current.state.status).toBe('idle');
  });

  it('creates a Peer instance on mount', () => {
    renderHook(() => usePeer('sender'));
    expect(mockPeerInstances).toHaveLength(1);
  });

  it('dispatches PEER_OPEN when peer emits open event', () => {
    const { result } = renderHook(() => usePeer('sender'));

    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    expect(result.current.state).toEqual({ status: 'awaiting_peer', peerId: 'my-peer-id' });
    expect(result.current.peerId).toBe('my-peer-id');
  });

  it('dispatches PEER_CONNECTED when connection opens in sender mode', () => {
    const { result } = renderHook(() => usePeer('sender'));

    // First open the peer
    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    expect(result.current.state.status).toBe('awaiting_peer');

    // Simulate incoming connection from a remote peer
    act(() => {
      const conn = new MockDataConnection('remote-peer-id');
      mockPeerInstances[0].emit('connection', conn);
      // Trigger the connection open event
      conn.emit('open');
    });

    expect(result.current.state).toEqual({ status: 'connected', peerId: 'remote-peer-id' });
  });

  it('dispatches ERROR when peer emits error event', () => {
    const { result } = renderHook(() => usePeer('sender'));

    act(() => {
      const err = Object.assign(new Error('Connection error'), { type: 'network' });
      mockPeerInstances[0].emit('error', err);
    });

    expect(result.current.state.status).toBe('error');
    if (result.current.state.status === 'error') {
      expect(result.current.state.message).toBe('Connection error');
      expect(result.current.state.retryable).toBe(true);
    }
  });

  it('marks error as non-retryable for peer-unavailable type', () => {
    const { result } = renderHook(() => usePeer('sender'));

    act(() => {
      const err = Object.assign(new Error('peer-unavailable'), { type: 'peer-unavailable' });
      mockPeerInstances[0].emit('error', err);
    });

    expect(result.current.state.status).toBe('error');
    if (result.current.state.status === 'error') {
      expect(result.current.state.retryable).toBe(false);
    }
  });

  it('dispatches EXPIRE after 5 minutes in awaiting_peer state', () => {
    const { result } = renderHook(() => usePeer('sender'));

    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    expect(result.current.state.status).toBe('awaiting_peer');

    act(() => {
      vi.advanceTimersByTime(5 * 60 * 1000); // 5 minutes
    });

    expect(result.current.state.status).toBe('expired');
  });

  it('does not expire before 5 minutes', () => {
    const { result } = renderHook(() => usePeer('sender'));

    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    act(() => {
      vi.advanceTimersByTime(4 * 60 * 1000 + 59 * 1000); // 4:59
    });

    expect(result.current.state.status).toBe('awaiting_peer');
  });

  it('destroys peer on unmount', () => {
    const { unmount } = renderHook(() => usePeer('sender'));
    const peer = mockPeerInstances[0];

    unmount();

    expect(peer.destroyed).toBe(true);
  });

  it('retry() creates a new Peer instance after error', async () => {
    const { result } = renderHook(() => usePeer('sender'));

    // Trigger error
    act(() => {
      const err = Object.assign(new Error('Some error'), { type: 'network' });
      mockPeerInstances[0].emit('error', err);
    });

    expect(result.current.state.status).toBe('error');

    // Call retry
    act(() => {
      result.current.retry();
    });

    // Give effect time to run
    await act(async () => {
      await Promise.resolve();
    });

    // A new peer instance should have been created
    expect(mockPeerInstances.length).toBeGreaterThan(1);
    expect(result.current.state.status).toBe('idle');
  });
});

describe('usePeer - receiver mode', () => {
  it('creates a Peer and dispatches PEER_OPEN with peerId on open', () => {
    const { result } = renderHook(() => usePeer('receiver', 'target-peer-id'));

    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    // Should be in awaiting_peer state after open
    expect(result.current.state.status).toBe('awaiting_peer');
  });

  it('returns peerId as null when idle', () => {
    const { result } = renderHook(() => usePeer('receiver', 'target-peer-id'));
    expect(result.current.peerId).toBeNull();
  });

  it('returns peerId after open event', () => {
    const { result } = renderHook(() => usePeer('receiver', 'target-peer-id'));

    act(() => {
      mockPeerInstances[0].emit('open', 'my-peer-id');
    });

    expect(result.current.peerId).toBe('my-peer-id');
  });
});

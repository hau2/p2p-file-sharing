import { useReducer, useEffect, useRef } from 'react';
import { Peer } from 'peerjs';
import type { DataConnection } from 'peerjs';
import { connectionReducer } from '../store/connectionReducer';
import { PEER_CONFIG } from '../lib/peer';
import type { ConnectionState } from '../types/transfer';

export interface UsePeerResult {
  state: ConnectionState;
  retry: () => void;
  peerId: string | null;
}

export function usePeer(mode: 'sender' | 'receiver', targetPeerId?: string): UsePeerResult {
  const [state, dispatch] = useReducer(connectionReducer, { status: 'idle' });
  const peerRef = useRef<Peer | null>(null);
  // Track whether we need to create a new peer (for retry)
  const shouldCreatePeer = useRef(true);

  useEffect(() => {
    if (!shouldCreatePeer.current) return;

    const peer = new Peer(PEER_CONFIG);
    peerRef.current = peer;
    shouldCreatePeer.current = false;

    peer.on('open', (id: string) => {
      dispatch({ type: 'PEER_OPEN', peerId: id });

      if (mode === 'receiver' && targetPeerId) {
        const conn: DataConnection = peer.connect(targetPeerId);
        conn.on('open', () => {
          dispatch({ type: 'PEER_CONNECTED', peerId: conn.peer });
        });
      }
    });

    if (mode === 'sender') {
      peer.on('connection', (conn: DataConnection) => {
        conn.on('open', () => {
          dispatch({ type: 'PEER_CONNECTED', peerId: conn.peer });
        });
      });
    }

    peer.on('error', (err: Error & { type?: string }) => {
      dispatch({
        type: 'ERROR',
        message: err.message,
        retryable: err.type !== 'peer-unavailable',
      });
    });

    peer.on('disconnected', () => {
      peer.reconnect();
    });

    return () => {
      peer.destroy();
      peerRef.current = null;
    };
  }, [mode, targetPeerId, shouldCreatePeer.current]); // eslint-disable-line react-hooks/exhaustive-deps

  // 5-minute expiration timer when in awaiting_peer state
  useEffect(() => {
    if (state.status !== 'awaiting_peer') return;

    const timeoutId = setTimeout(() => {
      dispatch({ type: 'EXPIRE' });
      if (peerRef.current) {
        peerRef.current.destroy();
        peerRef.current = null;
      }
    }, 5 * 60 * 1000);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [state.status]);

  const retry = () => {
    shouldCreatePeer.current = true;
    dispatch({ type: 'RESET' });
  };

  const peerId =
    state.status === 'awaiting_peer' || state.status === 'connected' ? state.peerId : null;

  return { state, retry, peerId };
}

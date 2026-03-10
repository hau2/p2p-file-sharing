import type { ConnectionState, ConnectionAction } from '../types/transfer';

export function connectionReducer(
  state: ConnectionState,
  action: ConnectionAction
): ConnectionState {
  switch (action.type) {
    case 'PEER_OPEN':
      return { status: 'awaiting_peer', peerId: action.peerId };

    case 'PEER_CONNECTED':
      return { status: 'connected', peerId: action.peerId };

    case 'EXPIRE':
      return { status: 'expired' };

    case 'ERROR':
      return { status: 'error', message: action.message, retryable: action.retryable };

    case 'RESET':
      return { status: 'idle' };

    default:
      return state;
  }
}

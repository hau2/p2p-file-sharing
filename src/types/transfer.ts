export type ConnectionState =
  | { status: 'idle' }
  | { status: 'awaiting_peer'; peerId: string }
  | { status: 'connected'; peerId: string }
  | { status: 'expired' }
  | { status: 'error'; message: string; retryable: boolean };

export type ConnectionAction =
  | { type: 'PEER_OPEN'; peerId: string }
  | { type: 'PEER_CONNECTED'; peerId: string }
  | { type: 'EXPIRE' }
  | { type: 'ERROR'; message: string; retryable: boolean }
  | { type: 'RESET' };

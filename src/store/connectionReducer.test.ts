import { connectionReducer } from './connectionReducer';
import type { ConnectionState, ConnectionAction } from '../types/transfer';

describe('connectionReducer', () => {
  describe('from idle state', () => {
    const idle: ConnectionState = { status: 'idle' };

    it('PEER_OPEN transitions to awaiting_peer with peerId', () => {
      const action: ConnectionAction = { type: 'PEER_OPEN', peerId: 'abc123' };
      const next = connectionReducer(idle, action);
      expect(next).toEqual({ status: 'awaiting_peer', peerId: 'abc123' });
    });

    it('RESET stays idle (returns current state)', () => {
      const action: ConnectionAction = { type: 'RESET' };
      const next = connectionReducer(idle, action);
      expect(next).toEqual({ status: 'idle' });
    });

    it('ERROR transitions to error state', () => {
      const action: ConnectionAction = { type: 'ERROR', message: 'Connection failed', retryable: true };
      const next = connectionReducer(idle, action);
      expect(next).toEqual({ status: 'error', message: 'Connection failed', retryable: true });
    });

    it('unknown action returns current state unchanged', () => {
      const action = { type: 'UNKNOWN_ACTION' } as unknown as ConnectionAction;
      const next = connectionReducer(idle, action);
      expect(next).toBe(idle);
    });
  });

  describe('from awaiting_peer state', () => {
    const awaiting: ConnectionState = { status: 'awaiting_peer', peerId: 'abc123' };

    it('PEER_CONNECTED transitions to connected with peerId', () => {
      const action: ConnectionAction = { type: 'PEER_CONNECTED', peerId: 'def456' };
      const next = connectionReducer(awaiting, action);
      expect(next).toEqual({ status: 'connected', peerId: 'def456' });
    });

    it('EXPIRE transitions to expired', () => {
      const action: ConnectionAction = { type: 'EXPIRE' };
      const next = connectionReducer(awaiting, action);
      expect(next).toEqual({ status: 'expired' });
    });

    it('ERROR transitions to error with message and retryable flag', () => {
      const action: ConnectionAction = { type: 'ERROR', message: 'peer-unavailable', retryable: false };
      const next = connectionReducer(awaiting, action);
      expect(next).toEqual({ status: 'error', message: 'peer-unavailable', retryable: false });
    });

    it('unknown action returns current state unchanged', () => {
      const action = { type: 'UNKNOWN_ACTION' } as unknown as ConnectionAction;
      const next = connectionReducer(awaiting, action);
      expect(next).toBe(awaiting);
    });
  });

  describe('from connected state', () => {
    const connected: ConnectionState = { status: 'connected', peerId: 'abc123' };

    it('ERROR transitions to error state', () => {
      const action: ConnectionAction = { type: 'ERROR', message: 'Network error', retryable: true };
      const next = connectionReducer(connected, action);
      expect(next).toEqual({ status: 'error', message: 'Network error', retryable: true });
    });

    it('unknown action returns current state unchanged', () => {
      const action = { type: 'UNKNOWN_ACTION' } as unknown as ConnectionAction;
      const next = connectionReducer(connected, action);
      expect(next).toBe(connected);
    });
  });

  describe('from error state', () => {
    const error: ConnectionState = { status: 'error', message: 'Something failed', retryable: true };

    it('RESET transitions to idle', () => {
      const action: ConnectionAction = { type: 'RESET' };
      const next = connectionReducer(error, action);
      expect(next).toEqual({ status: 'idle' });
    });

    it('ERROR transitions to new error state', () => {
      const action: ConnectionAction = { type: 'ERROR', message: 'New error', retryable: false };
      const next = connectionReducer(error, action);
      expect(next).toEqual({ status: 'error', message: 'New error', retryable: false });
    });

    it('unknown action returns current state unchanged', () => {
      const action = { type: 'UNKNOWN_ACTION' } as unknown as ConnectionAction;
      const next = connectionReducer(error, action);
      expect(next).toBe(error);
    });
  });

  describe('from expired state', () => {
    const expired: ConnectionState = { status: 'expired' };

    it('RESET transitions to idle', () => {
      const action: ConnectionAction = { type: 'RESET' };
      const next = connectionReducer(expired, action);
      expect(next).toEqual({ status: 'idle' });
    });

    it('ERROR transitions to error state', () => {
      const action: ConnectionAction = { type: 'ERROR', message: 'Error', retryable: true };
      const next = connectionReducer(expired, action);
      expect(next).toEqual({ status: 'error', message: 'Error', retryable: true });
    });

    it('unknown action returns current state unchanged', () => {
      const action = { type: 'UNKNOWN_ACTION' } as unknown as ConnectionAction;
      const next = connectionReducer(expired, action);
      expect(next).toBe(expired);
    });
  });
});

import { describe, it, expect } from 'vitest';
import { transferReducer, initialTransferState } from './transferReducer';
import type { TransferAction, FileTransferMeta } from '../types/transfer';
import { CHUNK_SIZE } from '../types/transfer';

const makeMeta = (overrides: Partial<FileTransferMeta> = {}): FileTransferMeta => ({
  fileIndex: 0,
  totalFiles: 2,
  name: 'test.bin',
  size: 100 * CHUNK_SIZE,
  fileType: 'application/octet-stream',
  chunkCount: 100,
  ...overrides,
});

describe('initialTransferState', () => {
  it('has status idle', () => {
    expect(initialTransferState.status).toBe('idle');
  });

  it('has empty selectedFiles array', () => {
    expect(initialTransferState.selectedFiles).toEqual([]);
  });

  it('has null pendingMeta', () => {
    expect(initialTransferState.pendingMeta).toBeNull();
  });

  it('has zero progress', () => {
    expect(initialTransferState.progress).toBe(0);
  });

  it('has zero perFileProgress', () => {
    expect(initialTransferState.perFileProgress).toBe(0);
  });

  it('has zero speedMBps', () => {
    expect(initialTransferState.speedMBps).toBe(0);
  });

  it('has zero currentFileIndex', () => {
    expect(initialTransferState.currentFileIndex).toBe(0);
  });

  it('has zero totalFiles', () => {
    expect(initialTransferState.totalFiles).toBe(0);
  });

  it('has zero bytesTransferred', () => {
    expect(initialTransferState.bytesTransferred).toBe(0);
  });

  it('has null error', () => {
    expect(initialTransferState.error).toBeNull();
  });
});

describe('SELECT_FILES', () => {
  it('sets status to selecting', () => {
    const files = [new File(['data'], 'test.txt')];
    const action: TransferAction = { type: 'SELECT_FILES', files };
    const state = transferReducer(initialTransferState, action);
    expect(state.status).toBe('selecting');
  });

  it('populates selectedFiles', () => {
    const files = [new File(['data'], 'test.txt'), new File(['data2'], 'test2.txt')];
    const action: TransferAction = { type: 'SELECT_FILES', files };
    const state = transferReducer(initialTransferState, action);
    expect(state.selectedFiles).toBe(files);
  });

  it('sets totalFiles from files array length', () => {
    const files = [new File(['a'], 'a.txt'), new File(['b'], 'b.txt')];
    const action: TransferAction = { type: 'SELECT_FILES', files };
    const state = transferReducer(initialTransferState, action);
    expect(state.totalFiles).toBe(2);
  });
});

describe('FILE_META_RECEIVED', () => {
  it('sets status to awaiting-accept', () => {
    const meta = makeMeta();
    const action: TransferAction = { type: 'FILE_META_RECEIVED', meta };
    const state = transferReducer(initialTransferState, action);
    expect(state.status).toBe('awaiting-accept');
  });

  it('stores pendingMeta', () => {
    const meta = makeMeta();
    const action: TransferAction = { type: 'FILE_META_RECEIVED', meta };
    const state = transferReducer(initialTransferState, action);
    expect(state.pendingMeta).toEqual(meta);
  });

  it('sets totalFiles from meta', () => {
    const meta = makeMeta({ totalFiles: 5 });
    const action: TransferAction = { type: 'FILE_META_RECEIVED', meta };
    const state = transferReducer(initialTransferState, action);
    expect(state.totalFiles).toBe(5);
  });
});

describe('ACCEPT', () => {
  it('sets status to transferring', () => {
    const prevState = { ...initialTransferState, status: 'awaiting-accept' as const };
    const action: TransferAction = { type: 'ACCEPT' };
    const state = transferReducer(prevState, action);
    expect(state.status).toBe('transferring');
  });
});

describe('DECLINE', () => {
  it('sets status to declined', () => {
    const prevState = { ...initialTransferState, status: 'awaiting-accept' as const };
    const action: TransferAction = { type: 'DECLINE' };
    const state = transferReducer(prevState, action);
    expect(state.status).toBe('declined');
  });
});

describe('CHUNK_SENT', () => {
  it('increments bytesTransferred', () => {
    const meta = makeMeta({ size: 100 * CHUNK_SIZE, chunkCount: 100 });
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      pendingMeta: meta,
      bytesTransferred: 0,
    };
    const action: TransferAction = { type: 'CHUNK_SENT', bytes: CHUNK_SIZE };
    const state = transferReducer(prevState, action);
    expect(state.bytesTransferred).toBe(CHUNK_SIZE);
  });

  it('recalculates perFileProgress', () => {
    const size = 100 * CHUNK_SIZE;
    const meta = makeMeta({ size, chunkCount: 100 });
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      pendingMeta: meta,
      bytesTransferred: 0,
    };
    const action: TransferAction = { type: 'CHUNK_SENT', bytes: CHUNK_SIZE };
    const state = transferReducer(prevState, action);
    expect(state.perFileProgress).toBeCloseTo(CHUNK_SIZE / size);
  });
});

describe('CHUNK_RECEIVED', () => {
  it('increments bytesTransferred', () => {
    const meta = makeMeta({ size: 100 * CHUNK_SIZE, chunkCount: 100 });
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      pendingMeta: meta,
      bytesTransferred: 0,
    };
    const action: TransferAction = { type: 'CHUNK_RECEIVED', bytes: CHUNK_SIZE };
    const state = transferReducer(prevState, action);
    expect(state.bytesTransferred).toBe(CHUNK_SIZE);
  });

  it('recalculates perFileProgress', () => {
    const size = 100 * CHUNK_SIZE;
    const meta = makeMeta({ size, chunkCount: 100 });
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      pendingMeta: meta,
      bytesTransferred: 49 * CHUNK_SIZE,
    };
    const action: TransferAction = { type: 'CHUNK_RECEIVED', bytes: CHUNK_SIZE };
    const state = transferReducer(prevState, action);
    expect(state.perFileProgress).toBeCloseTo(50 * CHUNK_SIZE / size);
  });
});

describe('FILE_COMPLETE', () => {
  it('increments currentFileIndex', () => {
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      currentFileIndex: 0,
      totalFiles: 3,
    };
    const action: TransferAction = { type: 'FILE_COMPLETE' };
    const state = transferReducer(prevState, action);
    expect(state.currentFileIndex).toBe(1);
  });

  it('resets perFileProgress to 0', () => {
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      perFileProgress: 0.75,
      currentFileIndex: 0,
      totalFiles: 2,
    };
    const action: TransferAction = { type: 'FILE_COMPLETE' };
    const state = transferReducer(prevState, action);
    expect(state.perFileProgress).toBe(0);
  });

  it('resets bytesTransferred to 0', () => {
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      bytesTransferred: 50 * CHUNK_SIZE,
      currentFileIndex: 0,
      totalFiles: 2,
    };
    const action: TransferAction = { type: 'FILE_COMPLETE' };
    const state = transferReducer(prevState, action);
    expect(state.bytesTransferred).toBe(0);
  });

  it('updates overall progress based on files completed', () => {
    const prevState = {
      ...initialTransferState,
      status: 'transferring' as const,
      currentFileIndex: 1,
      totalFiles: 4,
    };
    const action: TransferAction = { type: 'FILE_COMPLETE' };
    const state = transferReducer(prevState, action);
    // After completing file at index 1, currentFileIndex becomes 2, progress = 2/4
    expect(state.progress).toBeCloseTo(2 / 4);
  });
});

describe('TRANSFER_COMPLETE', () => {
  it('sets status to complete', () => {
    const prevState = { ...initialTransferState, status: 'transferring' as const };
    const action: TransferAction = { type: 'TRANSFER_COMPLETE' };
    const state = transferReducer(prevState, action);
    expect(state.status).toBe('complete');
  });

  it('sets progress to 1.0', () => {
    const prevState = { ...initialTransferState, status: 'transferring' as const };
    const action: TransferAction = { type: 'TRANSFER_COMPLETE' };
    const state = transferReducer(prevState, action);
    expect(state.progress).toBe(1);
  });
});

describe('TRANSFER_ERROR', () => {
  it('sets status to error', () => {
    const action: TransferAction = { type: 'TRANSFER_ERROR', message: 'Connection lost' };
    const state = transferReducer(initialTransferState, action);
    expect(state.status).toBe('error');
  });

  it('stores the error message', () => {
    const action: TransferAction = { type: 'TRANSFER_ERROR', message: 'Connection lost' };
    const state = transferReducer(initialTransferState, action);
    expect(state.error).toBe('Connection lost');
  });
});

describe('RESET_TRANSFER', () => {
  it('returns to initialTransferState', () => {
    const modifiedState = {
      status: 'complete' as const,
      selectedFiles: [new File(['x'], 'x.txt')],
      pendingMeta: makeMeta(),
      progress: 1,
      perFileProgress: 1,
      speedMBps: 5.2,
      currentFileIndex: 3,
      totalFiles: 3,
      bytesTransferred: 999,
      error: null,
    };
    const action: TransferAction = { type: 'RESET_TRANSFER' };
    const state = transferReducer(modifiedState, action);
    expect(state).toEqual(initialTransferState);
  });
});

describe('SET_SPEED', () => {
  it('updates speedMBps', () => {
    const action: TransferAction = { type: 'SET_SPEED', speedMBps: 3.5 };
    const state = transferReducer(initialTransferState, action);
    expect(state.speedMBps).toBe(3.5);
  });
});

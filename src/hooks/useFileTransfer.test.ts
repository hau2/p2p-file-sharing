import { renderHook, act } from '@testing-library/react';
import { useFileTransfer } from './useFileTransfer';

vi.mock('../lib/assembler', () => ({
  assembleAndDownload: vi.fn(),
}));

vi.mock('../lib/chunker', async (importOriginal) => {
  const original = await importOriginal<typeof import('../lib/chunker')>();
  return {
    ...original,
    fileChunkGenerator: vi.fn(),
  };
});

import { assembleAndDownload } from '../lib/assembler';
import { fileChunkGenerator } from '../lib/chunker';

function createMockConnection() {
  const listeners: Record<string, Function[]> = {};
  return {
    send: vi.fn(),
    on: vi.fn((event: string, handler: Function) => {
      (listeners[event] ??= []).push(handler);
    }),
    off: vi.fn(),
    dataChannel: {
      bufferedAmount: 0,
      bufferedAmountLowThreshold: 0,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    },
    // Helper to simulate incoming data
    _emit: (event: string, data: unknown) => {
      listeners[event]?.forEach(fn => fn(data));
    },
  };
}

function createMockFile(name: string, size: number, type = 'text/plain'): File {
  const content = new Uint8Array(size);
  return new File([content], name, { type });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useFileTransfer - selectFiles', () => {
  it('selectFiles sets state.selectedFiles and status to selecting', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    const files = [createMockFile('test.txt', 1024)];

    act(() => {
      result.current.selectFiles(files);
    });

    expect(result.current.state.status).toBe('selecting');
    expect(result.current.state.selectedFiles).toEqual(files);
  });

  it('works with null connection', () => {
    const { result } = renderHook(() => useFileTransfer(null));

    const files = [createMockFile('test.txt', 1024)];

    act(() => {
      result.current.selectFiles(files);
    });

    expect(result.current.state.status).toBe('selecting');
  });
});

describe('useFileTransfer - sendFiles sender flow', () => {
  it('sendFiles sends file-meta JSON first, then ArrayBuffer chunks', async () => {
    const conn = createMockConnection();

    // Mock fileChunkGenerator to yield 2 chunks
    const chunk1 = new ArrayBuffer(65536);
    const chunk2 = new ArrayBuffer(1024);
    (fileChunkGenerator as ReturnType<typeof vi.fn>).mockImplementation(async function* () {
      yield chunk1;
      yield chunk2;
    });

    const { result } = renderHook(() => useFileTransfer(conn as any));

    const file = createMockFile('test.txt', 66560);

    act(() => {
      result.current.selectFiles([file]);
    });

    // sendFiles should complete - start it and then simulate accept
    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendFiles();
    });

    // Simulate receiver sending 'accept'
    act(() => {
      conn._emit('data', { type: 'accept' });
    });

    await act(async () => {
      await sendPromise!;
    });

    // Verify conn.send was called: first with file-meta, then with chunks
    const calls = (conn.send as ReturnType<typeof vi.fn>).mock.calls;

    // First call should be file-meta
    expect(calls[0][0]).toMatchObject({
      type: 'file-meta',
      name: 'test.txt',
    });

    // Second and third calls should be ArrayBuffers
    expect(calls[1][0]).toBeInstanceOf(ArrayBuffer);
    expect(calls[2][0]).toBeInstanceOf(ArrayBuffer);

    // Last call should be transfer-complete
    const lastCall = calls[calls.length - 1][0];
    expect(lastCall).toMatchObject({ type: 'transfer-complete' });
  });

  it('backpressure: does not send chunks when bufferedAmount > 1MB, resumes when buffer drains', async () => {
    const conn = createMockConnection();

    const chunk1 = new ArrayBuffer(65536);
    (fileChunkGenerator as ReturnType<typeof vi.fn>).mockImplementation(async function* () {
      yield chunk1;
    });

    const { result } = renderHook(() => useFileTransfer(conn as any));

    const file = createMockFile('test.txt', 65536);

    act(() => {
      result.current.selectFiles([file]);
    });

    // Set buffered amount above 1MB threshold before sending
    conn.dataChannel.bufferedAmount = 2 * 1024 * 1024; // 2MB

    let sendPromise: Promise<void>;
    act(() => {
      sendPromise = result.current.sendFiles();
    });

    // Simulate receiver sending 'accept'
    act(() => {
      conn._emit('data', { type: 'accept' });
    });

    // At this point, chunk should not be sent yet (buffer is full)
    // The addEventListener should have been called to listen for bufferedamountlow
    await act(async () => {
      // Allow microtasks to run
      await Promise.resolve();
      await Promise.resolve();
    });

    // Verify addEventListener was called for bufferedamountlow
    expect(conn.dataChannel.addEventListener).toHaveBeenCalledWith(
      'bufferedamountlow',
      expect.any(Function)
    );

    // Drain the buffer
    conn.dataChannel.bufferedAmount = 0;

    // Simulate the bufferedamountlow event firing
    const addEventListenerMock = conn.dataChannel.addEventListener as ReturnType<typeof vi.fn>;
    const bufferedAmountLowHandler = addEventListenerMock.mock.calls.find(
      (call: unknown[]) => call[0] === 'bufferedamountlow'
    )?.[1];

    if (bufferedAmountLowHandler) {
      act(() => {
        bufferedAmountLowHandler();
      });
    }

    await act(async () => {
      await sendPromise!;
    });

    // Now chunk should have been sent
    const calls = (conn.send as ReturnType<typeof vi.fn>).mock.calls;
    const chunkCalls = calls.filter((c: unknown[]) => c[0] instanceof ArrayBuffer);
    expect(chunkCalls.length).toBeGreaterThan(0);
  });
});

describe('useFileTransfer - receiver flow', () => {
  it('on receiving file-meta, dispatches FILE_META_RECEIVED and populates pendingMeta', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    const meta = {
      type: 'file-meta',
      fileIndex: 0,
      totalFiles: 1,
      name: 'photo.jpg',
      size: 65536,
      fileType: 'image/jpeg',
      chunkCount: 1,
    };

    act(() => {
      conn._emit('data', meta);
    });

    expect(result.current.state.status).toBe('awaiting-accept');
    expect(result.current.state.pendingMeta).toMatchObject({
      name: 'photo.jpg',
      size: 65536,
    });
  });

  it('acceptTransfer sends accept message over connection', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    act(() => {
      conn._emit('data', {
        type: 'file-meta',
        fileIndex: 0,
        totalFiles: 1,
        name: 'doc.pdf',
        size: 1024,
        fileType: 'application/pdf',
        chunkCount: 1,
      });
    });

    act(() => {
      result.current.acceptTransfer();
    });

    expect(conn.send).toHaveBeenCalledWith({ type: 'accept' });
    expect(result.current.state.status).toBe('transferring');
  });

  it('declineTransfer sends decline message over connection', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    act(() => {
      conn._emit('data', {
        type: 'file-meta',
        fileIndex: 0,
        totalFiles: 1,
        name: 'doc.pdf',
        size: 1024,
        fileType: 'application/pdf',
        chunkCount: 1,
      });
    });

    act(() => {
      result.current.declineTransfer();
    });

    expect(conn.send).toHaveBeenCalledWith({ type: 'decline' });
    expect(result.current.state.status).toBe('declined');
  });

  it('on receiving ArrayBuffer chunk, increments bytesTransferred', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    // Set up file meta first
    act(() => {
      conn._emit('data', {
        type: 'file-meta',
        fileIndex: 0,
        totalFiles: 1,
        name: 'video.mp4',
        size: 131072,
        fileType: 'video/mp4',
        chunkCount: 2,
      });
    });

    act(() => {
      result.current.acceptTransfer();
    });

    const beforeBytes = result.current.state.bytesTransferred;

    act(() => {
      conn._emit('data', new ArrayBuffer(65536));
    });

    expect(result.current.state.bytesTransferred).toBe(beforeBytes + 65536);
  });

  it('on transfer-complete, calls assembleAndDownload', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    // Set up file meta
    act(() => {
      conn._emit('data', {
        type: 'file-meta',
        fileIndex: 0,
        totalFiles: 1,
        name: 'image.png',
        size: 65536,
        fileType: 'image/png',
        chunkCount: 1,
      });
    });

    act(() => {
      result.current.acceptTransfer();
    });

    // Receive a chunk
    act(() => {
      conn._emit('data', new ArrayBuffer(65536));
    });

    // Receive transfer-complete
    act(() => {
      conn._emit('data', { type: 'transfer-complete' });
    });

    expect(assembleAndDownload).toHaveBeenCalledWith(
      expect.any(Array),
      'image.png',
      'image/png'
    );
    expect(result.current.state.status).toBe('complete');
  });
});

describe('useFileTransfer - resetTransfer', () => {
  it('resetTransfer returns state to idle', () => {
    const conn = createMockConnection();
    const { result } = renderHook(() => useFileTransfer(conn as any));

    const files = [createMockFile('test.txt', 1024)];
    act(() => {
      result.current.selectFiles(files);
    });

    expect(result.current.state.status).toBe('selecting');

    act(() => {
      result.current.resetTransfer();
    });

    expect(result.current.state.status).toBe('idle');
    expect(result.current.state.selectedFiles).toEqual([]);
  });
});

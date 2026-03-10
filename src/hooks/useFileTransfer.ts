import { useReducer, useEffect, useRef, useCallback } from 'react';
import type { DataConnection } from 'peerjs';
import { transferReducer, initialTransferState } from '../store/transferReducer';
import { fileChunkGenerator, getChunkCount } from '../lib/chunker';
import { assembleAndDownload } from '../lib/assembler';
import type { TransferState, FileTransferMeta } from '../types/transfer';

export interface UseFileTransferResult {
  state: TransferState;
  selectFiles: (files: File[]) => void;
  sendFiles: () => Promise<void>;
  acceptTransfer: () => void;
  declineTransfer: () => void;
  resetTransfer: () => void;
}

const HIGH_WATERMARK = 1 * 1024 * 1024; // 1MB
const LOW_WATERMARK = 512 * 1024; // 512KB

interface DataChannelLike {
  bufferedAmount: number;
  bufferedAmountLowThreshold: number;
  addEventListener: (event: string, handler: EventListener) => void;
  removeEventListener: (event: string, handler: EventListener) => void;
}

function waitForBufferDrain(dc: DataChannelLike): Promise<void> {
  if (dc.bufferedAmount <= HIGH_WATERMARK) {
    return Promise.resolve();
  }
  dc.bufferedAmountLowThreshold = LOW_WATERMARK;
  return new Promise<void>((resolve) => {
    const handler = () => {
      dc.removeEventListener('bufferedamountlow', handler as EventListener);
      resolve();
    };
    dc.addEventListener('bufferedamountlow', handler as EventListener);
  });
}

export function useFileTransfer(connection: DataConnection | null): UseFileTransferResult {
  const [state, dispatch] = useReducer(transferReducer, initialTransferState);

  // Receiver: accumulate raw chunks for the current file
  const chunksRef = useRef<ArrayBuffer[]>([]);
  // Receiver: active file meta
  const currentMetaRef = useRef<FileTransferMeta | null>(null);

  // Speed tracking
  const speedWindowRef = useRef<{ bytes: number; startTime: number }>({
    bytes: 0,
    startTime: performance.now(),
  });

  // Promise resolver for awaiting receiver 'accept'
  const acceptResolverRef = useRef<(() => void) | null>(null);

  // Ref to hold selected files so sendFiles always reads current value
  const selectedFilesRef = useRef<File[]>([]);

  // Stable dispatch ref so useEffect closure captures the latest dispatch
  const dispatchRef = useRef(dispatch);
  dispatchRef.current = dispatch;

  const updateSpeed = useCallback((bytes: number) => {
    const now = performance.now();
    speedWindowRef.current.bytes += bytes;
    const elapsed = (now - speedWindowRef.current.startTime) / 1000;
    if (elapsed >= 1) {
      const speedMBps = speedWindowRef.current.bytes / elapsed / (1024 * 1024);
      dispatchRef.current({ type: 'SET_SPEED', speedMBps });
      speedWindowRef.current = { bytes: 0, startTime: now };
    }
  }, []);

  useEffect(() => {
    if (!connection) return;

    const onData = (data: unknown) => {
      // Handle chunks: ArrayBuffer, Uint8Array, or other typed arrays (varies by platform)
      if (data instanceof ArrayBuffer) {
        chunksRef.current.push(data);
        dispatchRef.current({ type: 'CHUNK_RECEIVED', bytes: data.byteLength });
        updateSpeed(data.byteLength);
        return;
      }
      if (ArrayBuffer.isView(data)) {
        const view = data as Uint8Array;
        const buffer = new ArrayBuffer(view.byteLength);
        new Uint8Array(buffer).set(new Uint8Array(view.buffer, view.byteOffset, view.byteLength));
        chunksRef.current.push(buffer);
        dispatchRef.current({ type: 'CHUNK_RECEIVED', bytes: buffer.byteLength });
        updateSpeed(buffer.byteLength);
        return;
      }

      if (data && typeof data === 'object') {
        const msg = data as Record<string, unknown>;

        if (msg.type === 'file-meta') {
          const meta: FileTransferMeta = {
            fileIndex: msg.fileIndex as number,
            totalFiles: msg.totalFiles as number,
            name: msg.name as string,
            size: msg.size as number,
            fileType: msg.fileType as string,
            chunkCount: msg.chunkCount as number,
          };

          // Multi-file: if this is not the first file, assemble the previous one
          if (currentMetaRef.current !== null && chunksRef.current.length > 0) {
            const prevMeta = currentMetaRef.current;
            assembleAndDownload(chunksRef.current, prevMeta.name, prevMeta.fileType);
            chunksRef.current = [];
          }

          currentMetaRef.current = meta;
          dispatchRef.current({ type: 'FILE_META_RECEIVED', meta });
          return;
        }

        if (msg.type === 'accept') {
          // Resolve pending sendFiles accept promise
          if (acceptResolverRef.current) {
            const resolve = acceptResolverRef.current;
            acceptResolverRef.current = null;
            resolve();
          }
          return;
        }

        if (msg.type === 'decline') {
          dispatchRef.current({ type: 'DECLINE' });
          return;
        }

        if (msg.type === 'transfer-complete') {
          // Assemble the last file
          if (currentMetaRef.current && chunksRef.current.length > 0) {
            const meta = currentMetaRef.current;
            assembleAndDownload(chunksRef.current, meta.name, meta.fileType);
            chunksRef.current = [];
            currentMetaRef.current = null;
          }
          dispatchRef.current({ type: 'TRANSFER_COMPLETE' });
          return;
        }
      }
    };

    connection.on('data', onData);

    return () => {
      connection.off('data', onData);
    };
  }, [connection, updateSpeed]);

  const selectFiles = useCallback((files: File[]) => {
    selectedFilesRef.current = files;
    dispatch({ type: 'SELECT_FILES', files });
  }, []);

  const sendFiles = useCallback(async () => {
    if (!connection) return;

    const files = selectedFilesRef.current;
    if (!files || files.length === 0) return;

    const dc = (connection as unknown as { dataChannel?: DataChannelLike }).dataChannel;

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const chunkCount = getChunkCount(file.size);

        // Send file-meta
        const meta: FileTransferMeta = {
          fileIndex: i,
          totalFiles: files.length,
          name: file.name,
          size: file.size,
          fileType: file.type || 'application/octet-stream',
          chunkCount,
        };
        connection.send({ type: 'file-meta' as const, ...meta });

        // Set pendingMeta on sender so progress tracking works
        dispatchRef.current({ type: 'FILE_META_RECEIVED', meta });

        // Wait for receiver to accept
        await new Promise<void>((resolve) => {
          acceptResolverRef.current = resolve;
        });

        dispatchRef.current({ type: 'ACCEPT' });

        // Stream chunks with backpressure
        for await (const chunk of fileChunkGenerator(file)) {
          if (dc) {
            await waitForBufferDrain(dc);
          }
          connection.send(chunk);
          dispatchRef.current({ type: 'CHUNK_SENT', bytes: chunk.byteLength });
          updateSpeed(chunk.byteLength);
        }

        dispatchRef.current({ type: 'FILE_COMPLETE' });
      }

      // Signal all files done
      connection.send({ type: 'transfer-complete' });
      dispatchRef.current({ type: 'TRANSFER_COMPLETE' });
    } catch (err) {
      dispatchRef.current({
        type: 'TRANSFER_ERROR',
        message: err instanceof Error ? err.message : 'Unknown error',
      });
      throw err;
    }
  }, [connection, updateSpeed]);

  const acceptTransfer = useCallback(() => {
    if (!connection) return;
    connection.send({ type: 'accept' });
    dispatch({ type: 'ACCEPT' });
  }, [connection]);

  const declineTransfer = useCallback(() => {
    if (!connection) return;
    connection.send({ type: 'decline' });
    dispatch({ type: 'DECLINE' });
  }, [connection]);

  const resetTransfer = useCallback(() => {
    chunksRef.current = [];
    currentMetaRef.current = null;
    acceptResolverRef.current = null;
    speedWindowRef.current = { bytes: 0, startTime: performance.now() };
    dispatch({ type: 'RESET_TRANSFER' });
  }, []);

  return {
    state,
    selectFiles,
    sendFiles,
    acceptTransfer,
    declineTransfer,
    resetTransfer,
  };
}

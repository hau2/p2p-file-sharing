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

// File transfer constants
export const CHUNK_SIZE = 64 * 1024; // 64KB

// File transfer message protocol
export type SenderMessage =
  | {
      type: 'file-meta';
      fileIndex: number;
      totalFiles: number;
      name: string;
      size: number;
      fileType: string;
      chunkCount: number;
    }
  | { type: 'transfer-complete' };

export type ReceiverMessage =
  | { type: 'accept' }
  | { type: 'decline' };

// Transfer status
export type TransferStatus =
  | 'idle'
  | 'selecting'
  | 'awaiting-accept'
  | 'transferring'
  | 'complete'
  | 'declined'
  | 'error';

// File transfer metadata
export interface FileTransferMeta {
  fileIndex: number;
  totalFiles: number;
  name: string;
  size: number;
  fileType: string;
  chunkCount: number;
}

// Transfer state
export interface TransferState {
  status: TransferStatus;
  selectedFiles: File[];
  pendingMeta: FileTransferMeta | null;
  progress: number;
  perFileProgress: number;
  speedMBps: number;
  currentFileIndex: number;
  totalFiles: number;
  bytesTransferred: number;
  error: string | null;
}

// Transfer actions
export type TransferAction =
  | { type: 'SELECT_FILES'; files: File[] }
  | { type: 'FILE_META_RECEIVED'; meta: FileTransferMeta }
  | { type: 'ACCEPT' }
  | { type: 'DECLINE' }
  | { type: 'CHUNK_SENT'; bytes: number }
  | { type: 'CHUNK_RECEIVED'; bytes: number }
  | { type: 'FILE_COMPLETE' }
  | { type: 'TRANSFER_COMPLETE' }
  | { type: 'TRANSFER_ERROR'; message: string }
  | { type: 'RESET_TRANSFER' }
  | { type: 'SET_SPEED'; speedMBps: number };

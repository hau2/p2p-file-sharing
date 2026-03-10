import type { TransferState, TransferAction } from '../types/transfer';

export const initialTransferState: TransferState = {
  status: 'idle',
  selectedFiles: [],
  pendingMeta: null,
  progress: 0,
  perFileProgress: 0,
  speedMBps: 0,
  currentFileIndex: 0,
  totalFiles: 0,
  bytesTransferred: 0,
  error: null,
};

export function transferReducer(state: TransferState, action: TransferAction): TransferState {
  switch (action.type) {
    case 'SELECT_FILES':
      return {
        ...state,
        status: 'selecting',
        selectedFiles: action.files,
        totalFiles: action.files.length,
      };

    case 'FILE_META_RECEIVED':
      return {
        ...state,
        status: 'awaiting-accept',
        pendingMeta: action.meta,
        totalFiles: action.meta.totalFiles,
      };

    case 'ACCEPT':
      return {
        ...state,
        status: 'transferring',
      };

    case 'DECLINE':
      return {
        ...state,
        status: 'declined',
      };

    case 'CHUNK_SENT': {
      const bytesTransferred = state.bytesTransferred + action.bytes;
      const perFileProgress = state.pendingMeta
        ? bytesTransferred / state.pendingMeta.size
        : 0;
      return {
        ...state,
        bytesTransferred,
        perFileProgress,
      };
    }

    case 'CHUNK_RECEIVED': {
      const bytesTransferred = state.bytesTransferred + action.bytes;
      const perFileProgress = state.pendingMeta
        ? bytesTransferred / state.pendingMeta.size
        : 0;
      return {
        ...state,
        bytesTransferred,
        perFileProgress,
      };
    }

    case 'FILE_COMPLETE': {
      const currentFileIndex = state.currentFileIndex + 1;
      const progress = state.totalFiles > 0 ? currentFileIndex / state.totalFiles : 0;
      return {
        ...state,
        currentFileIndex,
        perFileProgress: 0,
        bytesTransferred: 0,
        progress,
      };
    }

    case 'TRANSFER_COMPLETE':
      return {
        ...state,
        status: 'complete',
        progress: 1,
      };

    case 'TRANSFER_ERROR':
      return {
        ...state,
        status: 'error',
        error: action.message,
      };

    case 'RESET_TRANSFER':
      return initialTransferState;

    case 'SET_SPEED':
      return {
        ...state,
        speedMBps: action.speedMBps,
      };

    default:
      return state;
  }
}

import type { FileTransferMeta } from '../../types/transfer';

interface FilePreviewProps {
  meta: FileTransferMeta;
  onAccept: () => void;
  onDecline: () => void;
}

function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(1)} GB`;
}

export function FilePreview({ meta, onAccept, onDecline }: FilePreviewProps) {
  const displayName =
    meta.name.length > 30 ? meta.name.slice(0, 27) + '...' : meta.name;
  const filesLabel = meta.totalFiles === 1 ? '1 file' : `${meta.totalFiles} files`;

  return (
    <div className="flex flex-col gap-4 w-full">
      <div className="bg-gray-900 rounded-xl p-5 flex flex-col gap-2">
        <div className="flex justify-between items-center">
          <p className="font-semibold text-white text-lg truncate">{displayName}</p>
          <span className="text-xs text-gray-400 ml-2 shrink-0">{filesLabel}</span>
        </div>
        <div className="flex gap-4 text-sm text-gray-400">
          <span>{formatSize(meta.size)}</span>
          <span className="text-gray-500">|</span>
          <span>{meta.fileType}</span>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onAccept}
          className="flex-1 min-h-[44px] rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 active:bg-green-800 transition-colors focus:outline-none focus:ring-2 focus:ring-green-500 focus:ring-offset-2"
        >
          Accept
        </button>
        <button
          type="button"
          onClick={onDecline}
          className="flex-1 min-h-[44px] rounded-lg bg-red-600 text-white font-medium hover:bg-red-700 active:bg-red-800 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
        >
          Decline
        </button>
      </div>
    </div>
  );
}

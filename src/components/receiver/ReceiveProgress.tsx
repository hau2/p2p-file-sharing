import type { TransferStatus } from '../../types/transfer';

interface ReceiveProgressProps {
  progress: number;
  perFileProgress: number;
  speedMBps: number;
  currentFileIndex: number;
  totalFiles: number;
  status: TransferStatus;
}

export function ReceiveProgress({
  progress,
  speedMBps,
  currentFileIndex,
  totalFiles,
  status,
}: ReceiveProgressProps) {
  const pct = Math.round(progress * 100);
  const isComplete = status === 'complete';

  return (
    <div className="flex flex-col gap-4 w-full">
      {isComplete ? (
        <div className="flex flex-col items-center gap-2 text-green-400">
          <svg
            className="w-10 h-10"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2}
          >
            <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
          </svg>
          <p className="text-lg font-semibold">Download complete!</p>
        </div>
      ) : (
        <>
          <div className="flex justify-between text-sm text-gray-400">
            <span>{pct}%</span>
            <span>{speedMBps.toFixed(1)} MB/s</span>
          </div>
          <div className="bg-gray-800 rounded-full h-3">
            <div
              className="bg-indigo-500 rounded-full h-3 transition-all"
              style={{ width: `${pct}%` }}
            />
          </div>
          {totalFiles > 1 && (
            <p className="text-sm text-gray-400 text-center">
              File {currentFileIndex + 1} of {totalFiles}
            </p>
          )}
        </>
      )}
    </div>
  );
}

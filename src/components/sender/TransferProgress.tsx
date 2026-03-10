import type { TransferStatus } from '../../types/transfer';

interface TransferProgressProps {
  progress: number;
  perFileProgress: number;
  speedMBps: number;
  currentFileIndex: number;
  totalFiles: number;
  status: TransferStatus;
  onReset: () => void;
}

export function TransferProgress({
  progress,
  speedMBps,
  currentFileIndex,
  totalFiles,
  status,
  onReset,
}: TransferProgressProps) {
  const pct = Math.round(progress * 100);
  const isComplete = status === 'complete';
  const isTransferring = status === 'transferring';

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
          <p className="text-lg font-semibold">Transfer Complete!</p>
        </div>
      ) : (
        <>
          <div className="flex justify-between text-sm text-gray-400">
            <span className="tabular-nums">{pct}%</span>
            <span className="tabular-nums">{speedMBps.toFixed(1)} MB/s</span>
          </div>
          <div className="relative bg-gray-800 rounded-full h-3 overflow-hidden">
            <div
              className="absolute inset-y-0 left-0 bg-indigo-500 rounded-full transition-[width] duration-300 ease-out"
              style={{ width: `${pct}%` }}
            />
            {isTransferring && (
              <div
                className="absolute inset-y-0 left-0 rounded-full motion-safe:animate-shimmer"
                style={{
                  width: `${pct}%`,
                  background: 'linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.25) 50%, transparent 100%)',
                  backgroundSize: '200% 100%',
                }}
              />
            )}
          </div>
          {totalFiles > 1 && (
            <p className="text-sm text-gray-400 text-center">
              File {currentFileIndex + 1} of {totalFiles}
            </p>
          )}
        </>
      )}

      {isComplete && (
        <button
          type="button"
          onClick={onReset}
          className="min-h-[44px] w-full rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700 active:bg-indigo-800 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
        >
          New Transfer
        </button>
      )}
    </div>
  );
}

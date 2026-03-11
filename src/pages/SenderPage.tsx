import { usePeer } from '../hooks/usePeer';
import { useFileTransfer } from '../hooks/useFileTransfer';
import { buildShareUrl } from '../lib/peer';
import { QRDisplay } from '../components/sender/QRDisplay';
import { FileDropzone } from '../components/sender/FileDropzone';
import { TransferProgress } from '../components/sender/TransferProgress';
import { ConnectionStatus } from '../components/shared/ConnectionStatus';
import { ErrorBanner } from '../components/shared/ErrorBanner';
import { TabBar } from '../components/shared/TabBar';

export default function SenderPage() {
  const { state, retry, peerId, connection } = usePeer('sender');
  const shareUrl = peerId ? buildShareUrl(peerId) : null;
  const { state: transferState, selectFiles, sendFiles, resetTransfer } = useFileTransfer(connection);

  const showTabBar = state.status === 'idle' || state.status === 'awaiting_peer';

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-start pt-8 pb-8 p-4">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        <h1 className="text-xl font-bold text-white text-center">Drop</h1>

        {showTabBar && <TabBar />}

        {state.status === 'idle' && (
          <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-3 text-gray-400">
            <div className="h-8 w-8 rounded-full border-2 border-gray-500 border-t-indigo-400 animate-spin" />
            <p className="text-sm">Generating connection...</p>
          </div>
        )}

        {state.status === 'awaiting_peer' && shareUrl && (
          <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
            <p className="text-sm text-gray-400 text-center">
              Scan this QR code on another device to connect
            </p>
            <QRDisplay shareUrl={shareUrl} />
            <ConnectionStatus state={state} />
          </div>
        )}

        {state.status === 'connected' && (
          <div className="flex flex-col items-center gap-4 w-full">
            <ConnectionStatus state={state} />

            {(transferState.status === 'idle' || transferState.status === 'selecting') && (
              <div className="bg-gray-900 rounded-xl p-4 w-full">
                <FileDropzone
                  onFilesSelected={selectFiles}
                  onSend={sendFiles}
                  selectedFiles={transferState.selectedFiles}
                />
              </div>
            )}

            {transferState.status === 'awaiting-accept' && (
              <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-3 text-gray-400">
                <div className="h-8 w-8 rounded-full border-2 border-gray-500 border-t-indigo-400 animate-spin" />
                <p className="text-sm">Waiting for receiver to accept...</p>
              </div>
            )}

            {transferState.status === 'transferring' && (
              <div className="w-full">
                <TransferProgress
                  progress={transferState.progress}
                  perFileProgress={transferState.perFileProgress}
                  speedMBps={transferState.speedMBps}
                  currentFileIndex={transferState.currentFileIndex}
                  totalFiles={transferState.totalFiles}
                  status={transferState.status}
                  onReset={resetTransfer}
                />
              </div>
            )}

            {transferState.status === 'complete' && (
              <div className="w-full flex flex-col items-center gap-4">
                <TransferProgress
                  progress={transferState.progress}
                  perFileProgress={transferState.perFileProgress}
                  speedMBps={transferState.speedMBps}
                  currentFileIndex={transferState.currentFileIndex}
                  totalFiles={transferState.totalFiles}
                  status={transferState.status}
                  onReset={resetTransfer}
                />
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                >
                  Start New Transfer
                </button>
              </div>
            )}

            {transferState.status === 'declined' && (
              <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
                <p className="text-red-400 text-center">Receiver declined the transfer.</p>
                <button
                  type="button"
                  onClick={resetTransfer}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 active:bg-indigo-800 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                >
                  Start New Transfer
                </button>
              </div>
            )}

            {transferState.status === 'error' && (
              <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
                <p className="text-red-400 text-center">{transferState.error ?? 'Transfer failed.'}</p>
                <button
                  type="button"
                  onClick={resetTransfer}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 active:bg-indigo-800 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
                >
                  Try Again
                </button>
                <button
                  type="button"
                  onClick={() => window.location.reload()}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                >
                  Start New Transfer
                </button>
              </div>
            )}
          </div>
        )}

        {state.status === 'expired' && (
          <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
            <ConnectionStatus state={state} />
            <p className="text-sm text-gray-400 text-center">
              Your session has expired after 5 minutes.
            </p>
            <button
              type="button"
              onClick={retry}
              className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-indigo-600 text-white text-sm font-medium hover:bg-indigo-700 active:bg-indigo-800 transition-colors focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
            >
              Start New Session
            </button>
          </div>
        )}

        {state.status === 'error' && (
          <ErrorBanner
            message={state.message}
            retryable={state.retryable}
            onRetry={retry}
          />
        )}
      </div>
      <footer className="mt-auto pt-8 text-center text-xs text-gray-600">
        Le Cong Hau (leconghau095@gmail.com) 2026
      </footer>
    </div>
  );
}

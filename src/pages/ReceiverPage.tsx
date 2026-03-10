import { useParams, useNavigate } from 'react-router';
import { usePeer } from '../hooks/usePeer';
import { useFileTransfer } from '../hooks/useFileTransfer';
import { QRScanner } from '../components/receiver/QRScanner';
import { FilePreview } from '../components/receiver/FilePreview';
import { ReceiveProgress } from '../components/receiver/ReceiveProgress';
import { ConnectionStatus } from '../components/shared/ConnectionStatus';
import { ErrorBanner } from '../components/shared/ErrorBanner';
import { TabBar } from '../components/shared/TabBar';

export default function ReceiverPage() {
  const { peerId } = useParams<{ peerId: string }>();
  const navigate = useNavigate();
  const { state, retry, connection } = usePeer('receiver', peerId);
  const { state: transferState, acceptTransfer, declineTransfer } = useFileTransfer(connection);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-start pt-8 pb-8 p-4">
      <div className="w-full max-w-sm flex flex-col items-center gap-6">
        <h1 className="text-xl font-bold text-white text-center">Drop</h1>

        {!peerId && <TabBar />}

        {!peerId ? (
          <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
            <p className="text-sm text-gray-400 text-center">
              Scan a QR code to connect to the sender
            </p>
            <QRScanner onScan={(id) => navigate(`/receive/${id}`)} />
          </div>
        ) : (
          <>
            {state.status === 'idle' && (
              <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-3 text-gray-400">
                <div className="h-8 w-8 rounded-full border-2 border-gray-500 border-t-indigo-400 animate-spin" />
                <p className="text-sm">Connecting...</p>
              </div>
            )}

            {(state.status === 'awaiting_peer' || state.status === 'connected' || state.status === 'expired') && (
              <ConnectionStatus state={state} />
            )}

            {state.status === 'connected' && (
              <>
                {transferState.status === 'idle' && (
                  <div className="bg-gray-900 rounded-xl p-4 w-full">
                    <p className="text-lg font-medium text-green-400 text-center">
                      Connected! Waiting for files...
                    </p>
                  </div>
                )}

                {transferState.status === 'awaiting-accept' && transferState.pendingMeta && (
                  <div className="w-full">
                    <FilePreview
                      meta={transferState.pendingMeta}
                      onAccept={acceptTransfer}
                      onDecline={declineTransfer}
                    />
                  </div>
                )}

                {transferState.status === 'transferring' && (
                  <div className="w-full">
                    <ReceiveProgress
                      progress={transferState.progress}
                      perFileProgress={transferState.perFileProgress}
                      speedMBps={transferState.speedMBps}
                      currentFileIndex={transferState.currentFileIndex}
                      totalFiles={transferState.totalFiles}
                      status={transferState.status}
                    />
                  </div>
                )}

                {transferState.status === 'complete' && (
                  <div className="w-full flex flex-col items-center gap-4">
                    <ReceiveProgress
                      progress={transferState.progress}
                      perFileProgress={transferState.perFileProgress}
                      speedMBps={transferState.speedMBps}
                      currentFileIndex={transferState.currentFileIndex}
                      totalFiles={transferState.totalFiles}
                      status={transferState.status}
                    />
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                    >
                      Back to Home
                    </button>
                  </div>
                )}

                {transferState.status === 'declined' && (
                  <div className="bg-gray-900 rounded-xl p-4 w-full flex flex-col items-center gap-4">
                    <p className="text-yellow-400 text-center">You declined the transfer.</p>
                    <button
                      type="button"
                      onClick={() => navigate('/')}
                      className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                    >
                      Back to Home
                    </button>
                  </div>
                )}
              </>
            )}

            {state.status === 'error' && (
              <div className="w-full flex flex-col items-center gap-4">
                <ErrorBanner
                  message={state.message}
                  retryable={state.retryable}
                  onRetry={retry}
                />
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="min-h-[44px] inline-flex items-center justify-center px-6 py-2 rounded-lg bg-gray-800 text-white text-sm font-medium hover:bg-gray-700 active:bg-gray-600 transition-colors focus:outline-none focus:ring-2 focus:ring-gray-500 focus:ring-offset-2"
                >
                  Back to Home
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

import { useParams, useNavigate } from 'react-router';
import { usePeer } from '../hooks/usePeer';
import { useFileTransfer } from '../hooks/useFileTransfer';
import { QRScanner } from '../components/receiver/QRScanner';
import { FilePreview } from '../components/receiver/FilePreview';
import { ReceiveProgress } from '../components/receiver/ReceiveProgress';
import { ConnectionStatus } from '../components/shared/ConnectionStatus';
import { ErrorBanner } from '../components/shared/ErrorBanner';

export default function ReceiverPage() {
  const { peerId } = useParams<{ peerId: string }>();
  const navigate = useNavigate();
  const { state, retry, connection } = usePeer('receiver', peerId);
  const { state: transferState, acceptTransfer, declineTransfer } = useFileTransfer(connection);

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center gap-6">
        <h1 className="text-3xl font-bold">Receive Files</h1>

        {!peerId ? (
          <>
            <p className="text-sm text-gray-400 text-center">
              Scan a QR code to connect to the sender
            </p>
            <QRScanner onScan={(id) => navigate(`/receive/${id}`)} />
          </>
        ) : (
          <>
            {state.status === 'idle' && (
              <div className="flex flex-col items-center gap-3 text-gray-400">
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
                  <p className="text-lg font-medium text-green-400">
                    Connected! Waiting for files...
                  </p>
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

                {transferState.status === 'declined' && (
                  <p className="text-yellow-400 text-center">You declined the transfer.</p>
                )}
              </>
            )}

            {state.status === 'error' && (
              <ErrorBanner
                message={state.message}
                retryable={state.retryable}
                onRetry={retry}
              />
            )}
          </>
        )}
      </div>
    </div>
  );
}

import { usePeer } from '../hooks/usePeer';
import { buildShareUrl } from '../lib/peer';
import { QRDisplay } from '../components/sender/QRDisplay';
import { ConnectionStatus } from '../components/shared/ConnectionStatus';
import { ErrorBanner } from '../components/shared/ErrorBanner';

export default function SenderPage() {
  const { state, retry, peerId } = usePeer('sender');
  const shareUrl = peerId ? buildShareUrl(peerId) : null;

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md flex flex-col items-center gap-6">
        <h1 className="text-3xl font-bold">Send Files</h1>

        {state.status === 'idle' && (
          <div className="flex flex-col items-center gap-3 text-gray-400">
            <div className="h-8 w-8 rounded-full border-2 border-gray-500 border-t-indigo-400 animate-spin" />
            <p className="text-sm">Generating connection...</p>
          </div>
        )}

        {state.status === 'awaiting_peer' && shareUrl && (
          <>
            <p className="text-sm text-gray-400 text-center">
              Scan this QR code on another device to connect
            </p>
            <QRDisplay shareUrl={shareUrl} />
            <ConnectionStatus state={state} />
          </>
        )}

        {state.status === 'connected' && (
          <div className="flex flex-col items-center gap-4">
            <ConnectionStatus state={state} />
            <p className="text-lg font-medium text-green-400">
              Connected! Ready to transfer files.
            </p>
            <p className="text-sm text-gray-400 text-center">
              File transfer UI coming in the next phase.
            </p>
          </div>
        )}

        {state.status === 'expired' && (
          <div className="flex flex-col items-center gap-4">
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
    </div>
  );
}

import clsx from 'clsx';
import type { ConnectionState } from '../../types/transfer';
import { ErrorBanner } from './ErrorBanner';

interface ConnectionStatusProps {
  state: ConnectionState;
  onRetry?: () => void;
}

export function ConnectionStatus({ state, onRetry }: ConnectionStatusProps) {
  if (state.status === 'error') {
    return (
      <ErrorBanner
        message={state.message}
        retryable={state.retryable}
        onRetry={onRetry ?? (() => {})}
      />
    );
  }

  return (
    <div className="flex items-center gap-2">
      <StatusDot status={state.status} />
      <span
        className={clsx('text-sm font-medium', {
          'text-gray-400 animate-pulse': state.status === 'idle',
          'text-amber-600': state.status === 'awaiting_peer',
          'text-green-600': state.status === 'connected',
          'text-gray-500': state.status === 'expired',
        })}
      >
        {state.status === 'idle' && 'Initializing...'}
        {state.status === 'awaiting_peer' && 'Waiting for connection...'}
        {state.status === 'connected' && 'Connected'}
        {state.status === 'expired' && 'Session expired'}
      </span>
    </div>
  );
}

function StatusDot({ status }: { status: ConnectionState['status'] }) {
  return (
    <span
      className={clsx('inline-block h-2.5 w-2.5 rounded-full flex-shrink-0', {
        'bg-gray-300 animate-pulse': status === 'idle',
        'bg-amber-400': status === 'awaiting_peer',
        'bg-green-500': status === 'connected',
        'bg-gray-400': status === 'expired',
      })}
    />
  );
}

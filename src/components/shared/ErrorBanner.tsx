interface ErrorBannerProps {
  message: string;
  retryable: boolean;
  onRetry: () => void;
}

export function ErrorBanner({ message, retryable, onRetry }: ErrorBannerProps) {
  return (
    <div className="rounded-lg bg-red-50 border border-red-200 p-4">
      <div className="flex items-start gap-3">
        <span className="inline-block h-2.5 w-2.5 rounded-full bg-red-500 mt-1 flex-shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-red-800">{message}</p>
          {retryable && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 min-h-[44px] min-w-[44px] inline-flex items-center justify-center px-4 py-2 rounded-md bg-red-600 text-white text-sm font-medium hover:bg-red-700 active:bg-red-800 transition-colors focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2"
            >
              Try Again
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

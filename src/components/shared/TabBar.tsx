import clsx from 'clsx';
import { useNavigate, useLocation } from 'react-router';

export function TabBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const isSend = location.pathname === '/';

  return (
    <div role="tablist" className="flex w-full rounded-xl bg-gray-900 p-1 gap-1">
      <button
        role="tab"
        type="button"
        aria-selected={isSend}
        onClick={() => navigate('/')}
        className={clsx(
          'flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors min-h-[44px] flex items-center justify-center',
          isSend
            ? 'bg-indigo-600 text-white shadow'
            : 'text-gray-400 hover:text-white',
        )}
      >
        Send
      </button>
      <button
        role="tab"
        type="button"
        aria-selected={!isSend}
        onClick={() => navigate('/receive')}
        className={clsx(
          'flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors min-h-[44px] flex items-center justify-center',
          !isSend
            ? 'bg-indigo-600 text-white shadow'
            : 'text-gray-400 hover:text-white',
        )}
      >
        Receive
      </button>
    </div>
  );
}

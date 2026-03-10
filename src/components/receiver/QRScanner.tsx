import { Scanner } from '@yudiel/react-qr-scanner';

interface QRScannerProps {
  onScan: (peerId: string) => void;
}

function isSecureContext(): boolean {
  return (
    window.isSecureContext ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '[::1]'
  );
}

export function QRScanner({ onScan }: QRScannerProps) {
  if (!isSecureContext()) {
    return (
      <div className="rounded-lg bg-amber-50 border border-amber-200 p-4 max-w-sm mx-auto">
        <p className="text-sm font-medium text-amber-800">
          Camera access requires HTTPS. Please open this page over a secure connection.
        </p>
      </div>
    );
  }

  const handleScan = (results: { rawValue: string }[]) => {
    if (!results || results.length === 0) return;
    const rawValue = results[0].rawValue;
    // Extract peerId from URL like: http://example.com/#/receive/PEERID
    try {
      const url = new URL(rawValue);
      const hash = url.hash; // e.g. #/receive/abc123
      const match = hash.match(/\/receive\/([^/?#]+)/);
      if (match && match[1]) {
        onScan(match[1]);
      }
    } catch {
      // Not a valid URL — ignore
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <p className="text-sm text-gray-400 text-center">
        Point your camera at the QR code to connect
      </p>
      <div className="w-full max-w-[400px] overflow-hidden rounded-xl">
        <Scanner
          onScan={handleScan}
          constraints={{ facingMode: 'environment' }}
        />
      </div>
    </div>
  );
}

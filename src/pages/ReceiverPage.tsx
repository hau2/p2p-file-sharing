import { useParams } from 'react-router';

export default function ReceiverPage() {
  const { peerId } = useParams<{ peerId: string }>();

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col items-center justify-center p-4">
      <h1 className="text-3xl font-bold mb-4">Receive Files</h1>
      <p className="text-gray-400">Connecting to {peerId}...</p>
    </div>
  );
}

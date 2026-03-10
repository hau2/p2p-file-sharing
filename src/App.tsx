import { createHashRouter, RouterProvider } from 'react-router';
import SenderPage from './pages/SenderPage';
import ReceiverPage from './pages/ReceiverPage';

const router = createHashRouter([
  {
    path: '/',
    element: <SenderPage />,
  },
  {
    path: '/receive/:peerId?',
    element: <ReceiverPage />,
  },
]);

export default function App() {
  return <RouterProvider router={router} />;
}

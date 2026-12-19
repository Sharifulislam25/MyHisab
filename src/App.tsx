import { lazy, useEffect } from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { AppLayout } from './layouts/AppLayout';
import HomePage from './pages/HomePage';
import AddTransactionPage from './pages/AddTransactionPage';
import { FeedbackProvider } from './components/Feedback';
import { settingsRepository } from './repositories/settingsRepository';
import { applyTheme } from './lib/themes';

const TransactionsPage = lazy(() => import('./pages/TransactionsPage'));
const ReportsPage = lazy(() => import('./pages/ReportsPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const DebtsPage = lazy(() => import('./pages/DebtsPage'));
const DebtDetailPage = lazy(() => import('./pages/DebtDetailPage'));
const PersonPage = lazy(() => import('./pages/PersonPage'));
const WalletsPage = lazy(() => import('./pages/WalletsPage'));
const WalletDetailPage = lazy(() => import('./pages/WalletDetailPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const PeoplePage = lazy(() => import('./pages/PeoplePage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const NotFound = lazy(() => import('./pages/NotFoundPage'));

const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { path: '/', element: <HomePage /> },
      { path: '/transactions', element: <TransactionsPage /> },
      { path: '/add', element: <AddTransactionPage /> },
      { path: '/edit/:id', element: <AddTransactionPage /> },
      { path: '/reports', element: <ReportsPage /> },
      { path: '/categories', element: <CategoriesPage /> },
      { path: '/debts', element: <DebtsPage /> },
      { path: '/debts/:id', element: <DebtDetailPage /> },
      { path: '/people', element: <PeoplePage /> },
      { path: '/people/:contactId', element: <PersonPage /> },
      { path: '/profile', element: <ProfilePage /> },
      { path: '/wallets', element: <WalletsPage /> },
      { path: '/wallets/:id', element: <WalletDetailPage /> },
      { path: '/settings', element: <SettingsPage /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

function ThemeSync() {
  const s = useLiveQuery(() => settingsRepository.getAll(), []);
  useEffect(() => {
    if (s) applyTheme(s.theme, s.contrast);
  }, [s?.theme, s?.contrast]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}

export default function App() {
  return (
    <FeedbackProvider>
      <ThemeSync />
      <RouterProvider router={router} />
    </FeedbackProvider>
  );
}

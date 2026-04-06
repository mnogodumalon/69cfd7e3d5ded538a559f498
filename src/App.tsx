import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import DatenanfragePage from '@/pages/DatenanfragePage';
import DatenprofilPage from '@/pages/DatenprofilPage';
import MitgliedschaftPage from '@/pages/MitgliedschaftPage';
import DataUnionPage from '@/pages/DataUnionPage';

export default function App() {
  return (
    <ErrorBoundary>
      <HashRouter>
        <ActionsProvider>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<DashboardOverview />} />
              <Route path="datenanfrage" element={<DatenanfragePage />} />
              <Route path="datenprofil" element={<DatenprofilPage />} />
              <Route path="mitgliedschaft" element={<MitgliedschaftPage />} />
              <Route path="data-union" element={<DataUnionPage />} />
              <Route path="admin" element={<AdminPage />} />
            </Route>
          </Routes>
        </ActionsProvider>
      </HashRouter>
    </ErrorBoundary>
  );
}

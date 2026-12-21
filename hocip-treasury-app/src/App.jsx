import { useState, useEffect, useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Dashboard from './pages/Dashboard';
import Income from './pages/Income';
import Expenses from './pages/Expenses';
import MonthlyReport from './pages/MonthlyReport';
import AnnualReport from './pages/AnnualReport';
import Settings from './pages/Settings';
import { DataContext } from './context/DataContext';
import { loadData, saveData } from './utils/storage';
import './App.css';

export default function App() {
  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [toast, setToast]     = useState(null);
  const toastTimer = useRef(null);

  useEffect(() => {
    loadData()
      .then(d => setData(d))
      .catch(e => setLoadError(e.message))
      .finally(() => setLoading(false));
  }, []);

  async function updateData(newData) {
    setData(newData);
    const ok = await saveData(newData);
    clearTimeout(toastTimer.current);
    setToast(ok ? { kind: 'ok', text: 'Saved' } : { kind: 'error', text: 'Save failed — your last change was not written to disk' });
    toastTimer.current = setTimeout(() => setToast(null), ok ? 2500 : 6000);
  }

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="loading-spinner" />
        <p>Loading treasury data...</p>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="loading-screen load-error">
        <h1>Treasury data could not be opened</h1>
        <p>{loadError}</p>
        <p>Nothing has been changed or overwritten. Close the app and check the data file, or contact support.</p>
      </div>
    );
  }

  return (
    <DataContext.Provider value={{ data, updateData }}>
      <BrowserRouter>
        <AppShell toast={toast} />
      </BrowserRouter>
    </DataContext.Provider>
  );
}

function AppShell({ toast }) {
  const location = useLocation();

  return (
    <div className="app-layout">
      <Sidebar />
      <main className="main-content">
        {toast && (
          <div className={`save-toast ${toast.kind === 'error' ? 'save-toast-error' : ''}`} role="status">
            {toast.text}
          </div>
        )}

        <div key={location.pathname} className="route-transition">
          <Routes location={location}>
            <Route path="/"          element={<Navigate to="/dashboard" replace />} />
            <Route path="/dashboard" element={<Dashboard />} />
            <Route path="/income"    element={<Income />} />
            <Route path="/expenses"  element={<Expenses />} />
            <Route path="/monthly"   element={<MonthlyReport />} />
            <Route path="/annual"    element={<AnnualReport />} />
            <Route path="/settings"  element={<Settings />} />
          </Routes>
        </div>
      </main>
    </div>
  );
}

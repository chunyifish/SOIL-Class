import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { DashboardPage } from './pages/DashboardPage';
import { OverlayPage } from './pages/OverlayPage';

function AppRouter() {
  const [hash, setHash] = React.useState(window.location.hash);
  React.useEffect(() => {
    const updateHash = () => setHash(window.location.hash);
    window.addEventListener('hashchange', updateHash);
    return () => window.removeEventListener('hashchange', updateHash);
  }, []);

  if (window.soilAPI && hash.startsWith('#/overlay')) {
    document.documentElement.classList.add('overlay-mode');
    document.body.classList.add('overlay-mode');
    return <OverlayPage />;
  }

  if (window.soilAPI && hash.startsWith('#/dashboard')) {
    return <DashboardPage />;
  }


  return null;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>
);

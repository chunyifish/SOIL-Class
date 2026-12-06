import React from 'react';
import ReactDOM from 'react-dom/client';
import './index.css';
import { DashboardPage } from './pages/DashboardPage';
import { OverlayPage } from './pages/OverlayPage';
import { StudentPage } from './pages/StudentPage';

function AppRouter() {
  const hash = window.location.hash;

  if (hash.startsWith('#/overlay')) {
    document.documentElement.classList.add('overlay-mode');
    document.body.classList.add('overlay-mode');
    return <OverlayPage />;
  }

  if (hash.startsWith('#/dashboard')) {
    return <DashboardPage />;
  }

  // 預設路由（學生透過公網／區網網址連入）
  return <StudentPage />;
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AppRouter />
  </React.StrictMode>
);

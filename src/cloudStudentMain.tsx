import { StudentPage } from './pages/StudentPage';
import React from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { CloudDrawingStudentPage } from './pages/CloudDrawingStudentPage';
import { cloudDrawingProjectUrl } from './shared/cloudDrawing';

function StudentEntry() {
  const query = new URLSearchParams(window.location.search);
  const room = query.get('drawing');
  const session = query.get('session');
  if (room || session) {
    try {
      const api = cloudDrawingProjectUrl(query.get('api') || '');
      if (session) return <StudentPage cloud={{api,room:session}} />;
      return <CloudDrawingStudentPage api={api} room={room!} />;
    } catch {
      return <main className="p-6 text-on-surface">課堂連結不正確，請重新掃描老師提供的 QR Code。</main>;
    }
  }
  return <main className="p-6 text-on-surface">請掃描老師提供的 SOIL Class 課堂 QR Code。</main>;
}

createRoot(document.getElementById('root')!).render(<React.StrictMode><StudentEntry /></React.StrictMode>);

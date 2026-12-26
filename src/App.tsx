import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { EcosystemProvider } from './context/EcosystemContext';
import { ToastBar } from './components/ToastBar';
import { HomePage } from './pages/HomePage';
import { PosPage } from './pages/PosPage';
import { KitchenPage } from './pages/KitchenPage';
import { CustomerMenuPage } from './pages/CustomerMenuPage';
import { AdminPage } from './pages/AdminPage';
import { MemberPwaPage } from './pages/MemberPwaPage';

export const App: React.FC = () => {
  return (
    <EcosystemProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/pos" element={<PosPage />} />
          <Route path="/kitchen" element={<KitchenPage />} />
          <Route path="/kiosk" element={<CustomerMenuPage mode="kiosk" />} />
          <Route path="/menu" element={<CustomerMenuPage mode="online" />} />
          <Route path="/admin/*" element={<AdminPage />} />
          <Route path="/member" element={<MemberPwaPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
        <ToastBar />
      </BrowserRouter>
    </EcosystemProvider>
  );
};

export default App;

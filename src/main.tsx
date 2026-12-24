import React from 'react';
import ReactDOM from 'react-dom/client';
import { HeroUIProvider, ToastProvider } from '@heroui/react';
import { MotionConfig } from 'framer-motion';
import './i18n';
import './index.css';
import { AuthProvider } from './contexts/AuthContext';
import App from './App';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MotionConfig reducedMotion="user">
      <HeroUIProvider>
        <ToastProvider placement="top-center" />
        <AuthProvider>
          <App />
        </AuthProvider>
      </HeroUIProvider>
    </MotionConfig>
  </React.StrictMode>
);

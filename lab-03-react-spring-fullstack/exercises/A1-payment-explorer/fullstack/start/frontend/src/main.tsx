import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import PaymentExplorer from './components/PaymentExplorer';
import './style.css';

createRoot(document.getElementById('root')!).render(<React.StrictMode><PaymentExplorer /><App /></React.StrictMode>);

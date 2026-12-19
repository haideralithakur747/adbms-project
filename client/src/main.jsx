import React from 'react';
import ReactDOM from 'react-dom/client';
import { applyStoredTheme } from './theme.js';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import './styles.css';
import './theme.css';
applyStoredTheme();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter><App /></BrowserRouter>
  </React.StrictMode>,
);

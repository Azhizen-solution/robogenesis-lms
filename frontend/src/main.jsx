import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/styles.css';
import { LOGO_MARK } from './assets/brandAssets';

const link = document.createElement('link');
link.rel = 'icon';
link.href = LOGO_MARK;
document.head.appendChild(link);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

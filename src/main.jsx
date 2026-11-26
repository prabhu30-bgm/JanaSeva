import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './components/ui/styles/tokens.css';
import './components/ui/styles/components.css';
import 'leaflet/dist/leaflet.css';
import './styles/volunteer.css';
import './styles/admin.css';
import './styles/hub.css';
import './styles/landing.css';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

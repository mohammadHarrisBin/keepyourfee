import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/anton/400.css';
import '@fontsource/barlow/400.css';
import '@fontsource/barlow/500.css';
import '@fontsource/barlow/600.css';
import '@fontsource/barlow/700.css';
import '@fontsource-variable/jetbrains-mono';
import './styles/base.css';
import './styles/hero.css';
import './styles/challenge-jar.css';
import './styles/dashboard.css';
import './styles/share-truth.css';
import './styles/terminal.css';
import App from './App';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import SharedItineraryPage from './components/SharedItineraryPage';
import './index.css';
import { setupGlobalErrorHandlers } from './utils/errorHandler';

// Initialize global error handlers before rendering
setupGlobalErrorHandlers();

const shareRoute = window.location.pathname.match(/^\/share\/([^/]*)\/?$/);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {shareRoute
      ? <SharedItineraryPage shareId={shareRoute[1]} />
      : <App />}
  </StrictMode>,
);


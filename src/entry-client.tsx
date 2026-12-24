import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import App from './App.tsx';
import './index.css';

// Intro « bureau 3D » décidée par index.html : son code (et celui de la scène 3D) part tout de suite, en parallèle
// de l'hydratation, au lieu d'être demandé en cascade (App → intro → scène).
if (document.documentElement.classList.contains('diorama-intro')) {
  void import('./diorama/components/Diorama');
  void import('./diorama/components/DioramaScene');
}

const container = document.getElementById('root')!;
const app = (
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);

// Pre-rendered pages are hydrated; the dev server serves an empty shell, so it renders from scratch.
if (container.firstElementChild) hydrateRoot(container, app);
else createRoot(container).render(app);

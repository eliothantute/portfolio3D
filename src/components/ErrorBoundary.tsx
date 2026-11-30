import React from 'react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
  /** Ce qui s'affiche à la place des enfants s'ils plantent (rien par défaut). */
  fallback?: React.ReactNode;
}

/**
 * Isole une partie de l'interface : si un composant enfant plante (chunk lazy qui ne se charge pas,
 * WebGL indisponible…), seul ce bloc est remplacé par `fallback` au lieu de démonter tout le site.
 * Les Error Boundaries doivent encore être des composants classe en React 19.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[ErrorBoundary]', error);
  }

  render() {
    return this.state.failed ? (this.props.fallback ?? null) : this.props.children;
  }
}

import React, { useEffect, useState } from 'react';

// Renders children only after hydration, so WebGL/canvas/media-heavy pieces never run during
// the build-time server render and never block the pre-rendered text.
export const ClientOnly: React.FC<{ children: React.ReactNode; fallback?: React.ReactNode }> = ({ children, fallback = null }) => {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return <>{mounted ? children : fallback}</>;
};

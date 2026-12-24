import React, { useEffect, useRef, useState } from 'react';

interface VantaEffect {
  destroy?: () => void;
}

/**
 * Lazy-loaded Vanta.js NET background for HomePage and LoginPage.
 * - Opaque #F8F7EE background (backgroundAlpha: 1)
 * - 40% opacity #107A57 blended on #F8F7EE -> #9FC5B4 (0x9FC5B4)
 * - 1s fade-in after dynamic initialization
 * - Sits at z-0, underneath the global paper grain layer (z-[1]) and UI (z-10)
 */
export const VantaNetBackground: React.FC = () => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }

    let cancelled = false;
    let effect: VantaEffect | null = null;

    (async () => {
      try {
        const [THREE, vantaModule] = await Promise.all([
          import('three'),
          import('vanta/dist/vanta.net.min'),
        ]);
        if (cancelled || !containerRef.current) return;

        const NET = vantaModule.default;
        effect = NET({
          el: containerRef.current,
          THREE,
          mouseControls: true,
          touchControls: true,
          gyroControls: false,
          minHeight: 200.0,
          minWidth: 200.0,
          scale: 1.0,
          scaleMobile: 1.0,
          backgroundAlpha: 1.0,
          backgroundColor: 0xf8f7ee,
          color: 0x9fc5b4,
          points: 14.0,
          maxDistance: 24.0,
          spacing: 14.0,
          showDots: true,
        });

        if (!cancelled) {
          requestAnimationFrame(() => {
            if (!cancelled) setReady(true);
          });
        }
      } catch {
        // Silently fall back to static canvas background if WebGL is unavailable
      }
    })();

    return () => {
      cancelled = true;
      try {
        effect?.destroy?.();
      } catch {
        // ignore cleanup errors
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className={`fixed inset-0 z-0 pointer-events-none transition-opacity duration-1000 ease-out ${
        ready ? 'opacity-100' : 'opacity-0'
      }`}
    />
  );
};

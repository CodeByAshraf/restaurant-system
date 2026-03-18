/**
 * NavigationProgress — thin top progress bar on page transitions
 *
 * WHY:
 * When navigating between pages (React Router + lazy modules), there is
 * a brief delay while the chunk downloads and renders. Without feedback,
 * the user doesn't know if their click registered — they click again,
 * or think the app is broken.
 *
 * A thin progress bar at the top (à la YouTube / GitHub) gives immediate
 * feedback: "your click worked, something is loading."
 *
 * HOW IT WORKS:
 * React Router's `useNavigation()` hook returns a `state` value:
 *   'idle'     — no transition in progress
 *   'loading'  — navigating to a new route
 *   'submitting' — form submission in progress (not used here)
 *
 * We watch `state === 'loading'` and show the bar with a CSS animation
 * that goes from 0% → 85% (never reaches 100% — that happens when idle).
 * When idle, we quickly animate to 100% then fade out.
 *
 * WHY CSS ANIMATION not JS timer:
 * CSS animations run on the compositor thread — they're smooth even when
 * JS is busy parsing the lazy module chunk.
 *
 * NOTE: useNavigation is from react-router-dom, NOT our NavigationContext.
 * They're different hooks with different purposes.
 */

import { useEffect, useState } from 'react';
import { useNavigation } from 'react-router-dom';

export default function NavigationProgress() {
  const navigation = useNavigation();
  const isLoading  = navigation.state === 'loading';

  // Two-phase animation: loading → completing → hidden
  const [phase, setPhase] = useState('hidden'); // 'hidden' | 'loading' | 'completing'

  useEffect(() => {
    let timer;
    if (isLoading) {
      setPhase('loading');
    } else if (phase === 'loading') {
      // Navigation finished — complete the bar then hide it
      setPhase('completing');
      timer = setTimeout(() => setPhase('hidden'), 400);
    }
    return () => clearTimeout(timer);
  }, [isLoading]); // eslint-disable-line react-hooks/exhaustive-deps

  if (phase === 'hidden') return null;

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      right: 0,
      height: 3,
      zIndex: 9999,
      pointerEvents: 'none',
      overflow: 'hidden',
    }}>
      <div style={{
        height: '100%',
        background: 'linear-gradient(90deg, var(--accent), var(--accent2, var(--accent)))',
        borderRadius: '0 2px 2px 0',
        boxShadow: '0 0 8px var(--accent)',
        // Loading phase: animate to ~85% and hold
        // Completing phase: jump to 100%
        width: phase === 'completing' ? '100%' : '0%',
        animation: phase === 'loading'
          ? 'navProgress 2s cubic-bezier(0.1, 0.4, 0.3, 1) forwards'
          : 'none',
        transition: phase === 'completing'
          ? 'width 0.25s ease-out, opacity 0.15s 0.25s ease'
          : 'none',
        opacity: phase === 'completing' ? 0 : 1,
      }} />

      <style>{`
        @keyframes navProgress {
          0%   { width: 0%; }
          20%  { width: 30%; }
          50%  { width: 60%; }
          80%  { width: 78%; }
          100% { width: 85%; }
        }
      `}</style>
    </div>
  );
}

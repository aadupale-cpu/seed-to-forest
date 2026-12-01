import { useEffect, useState } from 'react';
import { useProgress } from '@react-three/drei';

export function LoadingScreen({ dataReady, sceneReady }) {
  const { active, progress, total } = useProgress();
  const [readyToFade, setReadyToFade] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const effectiveProgress = !dataReady
    ? 8
    : total > 0
      ? Math.max(15, progress)
      : sceneReady
        ? 100
        : 25;

  const isSettled = dataReady && sceneReady && !active && (total === 0 || progress >= 100);

  useEffect(() => {
    if (!isSettled) {
      setReadyToFade(false);
      return;
    }
    const settleTimer = setTimeout(() => setReadyToFade(true), 240);
    return () => clearTimeout(settleTimer);
  }, [isSettled]);

  // Safety fallback so the loader can never hang indefinitely
  useEffect(() => {
    if (!dataReady || !sceneReady) return;
    const safety = setTimeout(() => setReadyToFade(true), 4000);
    return () => clearTimeout(safety);
  }, [dataReady, sceneReady]);

  useEffect(() => {
    if (!readyToFade) return;
    const hideTimer = setTimeout(() => setDismissed(true), 420);
    return () => clearTimeout(hideTimer);
  }, [readyToFade]);

  if (dismissed) return null;

  const pct = Math.min(100, Math.round(readyToFade ? 100 : effectiveProgress));

  return (
    <div
      className={`loader-screen ${readyToFade ? 'loader-done' : ''}`}
      role="status"
      aria-live="polite"
      aria-label="Loading 3D scene"
    >
      <div className="loader-inner">
        <p className="loader-kicker">Seed to Forest</p>
        <div className="loader-bar-track">
          <div className="loader-bar-fill" style={{ width: `${pct}%` }} />
        </div>
        <p className="loader-pct">{pct}%</p>
      </div>
    </div>
  );
}

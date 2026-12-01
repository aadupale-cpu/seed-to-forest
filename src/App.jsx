import { useEffect, useState } from 'react';
import { loadCoreData } from './data/loadManifest.js';
import { useScrollProgress } from './scroll/useScrollProgress.js';
import { SceneRoot } from './scene/SceneRoot.jsx';
import { Overlay } from './ui/Overlay.jsx';
import { LoadingScreen } from './ui/LoadingScreen.jsx';

export default function App() {
  useScrollProgress();

  const [coreData, setCoreData] = useState(null);
  const [error, setError] = useState(null);
  const [sceneReady, setSceneReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    loadCoreData()
      .then((data) => {
        if (mounted) setCoreData(data);
      })
      .catch((err) => {
        if (mounted) setError(err);
      });
    return () => {
      mounted = false;
    };
  }, []);

  if (error) {
    return (
      <div className="error-fallback" role="alert">
        <h1>Unable to load Seed to Forest assets</h1>
        <p>{error.message}</p>
      </div>
    );
  }

  return (
    <div id="top" className="scroll-page">
      {coreData && (
        <>
          <SceneRoot
            manifest={coreData.manifest}
            plantsLayout={coreData.plantsLayout}
            onSceneReady={() => setSceneReady(true)}
          />
          <Overlay stages={coreData.manifest.stages} />
        </>
      )}

      <LoadingScreen dataReady={Boolean(coreData)} sceneReady={sceneReady} />
    </div>
  );
}

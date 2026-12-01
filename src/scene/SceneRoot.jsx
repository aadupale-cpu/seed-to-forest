import { lazy, Suspense, useEffect, useState } from 'react';
import * as THREE from 'three';
import { Canvas, useFrame } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import {
  notifyScrollListeners,
  scrollStore,
} from '../scroll/useScrollProgress.js';
import { preloadCoreModels, preloadForestModels } from './assets.js';
import { CameraRig } from './CameraRig.jsx';
import { LightRig } from './LightRig.jsx';
import { SoilBlock } from './SoilBlock.jsx';
import { SoilParticles } from './SoilParticles.jsx';
import { Seed } from './Seed.jsx';
import { Roots } from './Roots.jsx';
import { Seedling } from './Seedling.jsx';
import { GroundAndDawn } from './GroundAndDawn.jsx';
import { HeroPlant } from './HeroPlant.jsx';
import { Patch } from './Patch.jsx';
import { MeadowButterflies } from './Animals.jsx';
import { DustSprites } from './DustSprites.jsx';

const LazyForest = lazy(() => import('./Forest.jsx'));

function ScrollDamper({ onShouldMountForest }) {
  const [forestTriggered, setForestTriggered] = useState(false);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    if (scrollStore.reducedMotion) {
      scrollStore.current = scrollStore.target;
    } else {
      scrollStore.current = THREE.MathUtils.damp(
        scrollStore.current,
        scrollStore.target,
        4,
        dt
      );
    }

    notifyScrollListeners();

    if (!forestTriggered && scrollStore.current > 0.36) {
      preloadForestModels();
    }
    if (!forestTriggered && scrollStore.current > 0.5) {
      setForestTriggered(true);
      onShouldMountForest();
    }
  });

  return null;
}

export function SceneRoot({ manifest, plantsLayout, onSceneReady }) {
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 768 : false
  );
  const [perfDegraded, setPerfDegraded] = useState(false);
  const [isHidden, setIsHidden] = useState(false);
  const [mountForest, setMountForest] = useState(false);

  useEffect(() => {
    preloadCoreModels();
  }, []);

  useEffect(() => {
    const onResize = () => setIsMobile(window.innerWidth < 768);
    const onVisibility = () => setIsHidden(document.hidden);

    window.addEventListener('resize', onResize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const seedPos = manifest.placement?.seed_centre || [0, -1.2, 0];
  const maxDpr = perfDegraded ? 1 : isMobile ? 1.25 : 1.5;
  const lowPerf = isMobile || perfDegraded;

  return (
    <div className="canvas-shell" aria-hidden="true">
      <Canvas
        dpr={[1, maxDpr]}
        frameloop={isHidden ? 'demand' : 'always'}
        performance={{ min: 0.5 }}
        camera={{ fov: 45, near: 0.02, far: 110, position: [0, -0.6, 3.2] }}
        gl={{
          antialias: !perfDegraded,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={() => {
          onSceneReady?.();
        }}
      >
        <PerformanceMonitor
          onDecline={() => setPerfDegraded(true)}
          flipflops={2}
        />

        <ScrollDamper onShouldMountForest={() => setMountForest(true)} />
        <CameraRig
          keyframes={manifest.camera_keyframes}
          stages={manifest.stages}
        />
        <LightRig keyframes={manifest.light_keyframes} />

        <Suspense fallback={null}>
          <SoilBlock />
          <SoilParticles />
          <Seed position={seedPos} />
          <Roots position={seedPos} />
          <Seedling position={seedPos} />
          <GroundAndDawn />
          <HeroPlant />
          <Patch layout={plantsLayout} lowPerf={lowPerf} />
          <MeadowButterflies />
          <DustSprites />
        </Suspense>

        {mountForest && (
          <Suspense fallback={null}>
            <LazyForest lowPerf={lowPerf} />
          </Suspense>
        )}
      </Canvas>
    </div>
  );
}

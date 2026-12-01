import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { getSharedPlantMaterial, mergeGeometry, modelUrl } from './assets.js';
import { growth, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

const SEEDLING_SCALE_MULTIPLIER = 7.5;

export function Seedling({ position = [0, -1.2, 0] }) {
  const groupRef = useRef(null);
  const gltf = useGLTF(modelUrl('seedling'));
  const geometry = useMemo(() => mergeGeometry(gltf.scene), [gltf.scene]);
  const material = useMemo(() => getSharedPlantMaterial(), []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    if (!group) return;

    const p = scrollStore.current;
    if (p <= 0.295 || p >= 0.5) {
      group.visible = false;
      return;
    }

    group.visible = true;
    // Grow from 0 -> 1 over 0.30-0.45 with easeOutBack, scaled by 7.5x so it emerges through y=0 by 0.42
    const g = growth(p, 0.3, 0.45, true);
    // Seamlessly yield to HeroPlant after 0.45
    const handoff = p > 0.45 ? 1 - smootherstep(0.45, 0.495, p) : 1;
    const s = Math.max(1e-4, g * handoff * SEEDLING_SCALE_MULTIPLIER);
    group.scale.setScalar(s);

    if (!scrollStore.reducedMotion) {
      const t = clock.getElapsedTime();
      const swayAmp = 0.03 * Math.min(1, g) * handoff;
      group.rotation.z = Math.sin(t * 2.1) * swayAmp;
      group.rotation.x = Math.cos(t * 1.6) * swayAmp * 0.5;
    } else {
      group.rotation.set(0, 0, 0);
    }
  });

  return (
    <group ref={groupRef} position={position} visible={false}>
      <mesh geometry={geometry} material={material} />
    </group>
  );
}

import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { useGLTF } from '@react-three/drei';
import { getSharedPlantMaterial, mergeGeometry, modelUrl } from './assets.js';
import { growth, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

export function Roots({ position = [0, -1.2, 0] }) {
  const meshRef = useRef(null);
  const gltf = useGLTF(modelUrl('roots'));
  const geometry = useMemo(() => mergeGeometry(gltf.scene), [gltf.scene]);
  const material = useMemo(() => getSharedPlantMaterial(), []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(() => {
    const mesh = meshRef.current;
    if (!mesh) return;

    const p = scrollStore.current;
    if (p <= 0.275 || p > 0.55) {
      mesh.visible = false;
      return;
    }

    mesh.visible = true;
    const gY = growth(p, 0.28, 0.4, false);
    const gXZ = growth(p, 0.3, 0.42, false);
    const fadeOut = p > 0.46 ? 1 - smootherstep(0.46, 0.55, p) : 1;

    mesh.scale.set(
      Math.max(1e-4, gXZ * fadeOut),
      Math.max(1e-4, gY * fadeOut),
      Math.max(1e-4, gXZ * fadeOut)
    );
  });

  return (
    <mesh
      ref={meshRef}
      position={position}
      geometry={geometry}
      material={material}
      visible={false}
    />
  );
}

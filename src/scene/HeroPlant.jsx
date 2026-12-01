import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import {
  createHeroSwayMaterial,
  mergeGeometry,
  modelUrl,
  textureUrl,
} from './assets.js';
import { clamp, growth } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

export function HeroPlant() {
  const groupRef = useRef(null);
  const plantRef = useRef(null);
  const shadowRef = useRef(null);
  const shadowMatRef = useRef(null);

  const gltf = useGLTF(modelUrl('plant'));
  const softShadowTex = useTexture(textureUrl('soft_shadow.png'));

  const geometry = useMemo(() => mergeGeometry(gltf.scene), [gltf.scene]);
  const swayMat = useMemo(() => createHeroSwayMaterial(), []);

  useEffect(() => {
    return () => {
      geometry.dispose();
      swayMat.dispose();
    };
  }, [geometry, swayMat]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    const plant = plantRef.current;
    const shadow = shadowRef.current;
    const shadowMat = shadowMatRef.current;
    if (!group || !plant || !shadow || !shadowMat) return;

    const p = scrollStore.current;
    if (p <= 0.445) {
      group.visible = false;
      return;
    }

    group.visible = true;
    const g = growth(p, 0.45, 0.6, true);
    const clampedG = clamp(g, 0, 1);

    plant.scale.setScalar(Math.max(1e-4, g));
    // Gentle organic unfurl rotation as the plant opens
    plant.rotation.y = (1 - clampedG) * -0.38;

    shadow.scale.setScalar(0.6 * Math.max(0.05, clampedG));
    shadowMat.opacity = 0.55 * clampedG;

    const uniforms = swayMat.userData.swayUniforms;
    if (uniforms) {
      uniforms.uTime.value = clock.getElapsedTime();
      uniforms.uSwayStrength.value = scrollStore.reducedMotion ? 0 : 1;
    }
  });

  return (
    <group ref={groupRef} position={[0, 0, 0]} visible={false}>
      <mesh ref={plantRef} geometry={geometry} material={swayMat} />
      <mesh
        ref={shadowRef}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0.004, 0]}
      >
        <planeGeometry args={[1, 1]} />
        <meshBasicMaterial
          ref={shadowMatRef}
          map={softShadowTex}
          transparent
          opacity={0}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

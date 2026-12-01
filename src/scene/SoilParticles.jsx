import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { textureUrl } from './assets.js';
import { mulberry32, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

const PARTICLE_COUNT = 300;

export function SoilParticles() {
  const pointsRef = useRef(null);
  const matRef = useRef(null);
  const glowTex = useTexture(textureUrl('glow_particle.png'));

  const { geometry, basePositions, phases } = useMemo(() => {
    const rand = mulberry32(42);
    const positions = new Float32Array(PARTICLE_COUNT * 3);
    const base = new Float32Array(PARTICLE_COUNT * 3);
    const ph = new Float32Array(PARTICLE_COUNT * 2);

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const x = (rand() - 0.5) * 6.4;
      const y = -3.0 + rand() * 2.8; // y between -3.0 and -0.2
      const z = 0.02 + rand() * 1.4;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;

      base[i * 3] = x;
      base[i * 3 + 1] = y;
      base[i * 3 + 2] = z;

      ph[i * 2] = rand() * Math.PI * 2;
      ph[i * 2 + 1] = 0.25 + rand() * 0.55;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return { geometry: geo, basePositions: base, phases: ph };
  }, []);

  useEffect(() => {
    return () => geometry.dispose();
  }, [geometry]);

  useFrame(({ clock }) => {
    const points = pointsRef.current;
    const mat = matRef.current;
    if (!points || !mat) return;

    const p = scrollStore.current;
    if (scrollStore.reducedMotion || p > 0.52) {
      points.visible = false;
      return;
    }

    points.visible = true;
    const fadeOut = 1 - smootherstep(0.38, 0.52, p);
    mat.opacity = 0.24 * fadeOut;

    const t = clock.getElapsedTime();
    const posAttr = geometry.attributes.position;
    const arr = posAttr.array;

    for (let i = 0; i < PARTICLE_COUNT; i++) {
      const phase = phases[i * 2];
      const speed = phases[i * 2 + 1];
      arr[i * 3] = basePositions[i * 3] + Math.sin(t * speed * 0.5 + phase) * 0.04;
      arr[i * 3 + 1] =
        basePositions[i * 3 + 1] + Math.cos(t * speed * 0.4 + phase) * 0.035;
    }
    posAttr.needsUpdate = true;
  });

  return (
    <points ref={pointsRef} geometry={geometry} frustumCulled={false}>
      <pointsMaterial
        ref={matRef}
        map={glowTex}
        color="#f2c46b"
        size={0.055}
        sizeAttenuation
        transparent
        opacity={0.24}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  );
}

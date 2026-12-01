import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useGLTF, useTexture } from '@react-three/drei';
import {
  getSharedPlantMaterial,
  mergeGeometry,
  modelUrl,
  textureUrl,
} from './assets.js';
import { smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

export function Seed({ position = [0, -1.2, 0] }) {
  const groupRef = useRef(null);
  const halfARef = useRef(null);
  const halfBRef = useRef(null);
  const glowRef = useRef(null);
  const glowMatRef = useRef(null);

  const halfAGltf = useGLTF(modelUrl('seed_half_a'));
  const halfBGltf = useGLTF(modelUrl('seed_half_b'));
  const glowTex = useTexture(textureUrl('glow_particle.png'));

  const geoA = useMemo(() => mergeGeometry(halfAGltf.scene), [halfAGltf.scene]);
  const geoB = useMemo(() => mergeGeometry(halfBGltf.scene), [halfBGltf.scene]);
  const sharedMat = useMemo(() => getSharedPlantMaterial(), []);

  useEffect(() => {
    return () => {
      geoA.dispose();
      geoB.dispose();
    };
  }, [geoA, geoB]);

  useFrame(({ clock }) => {
    const group = groupRef.current;
    const halfA = halfARef.current;
    const halfB = halfBRef.current;
    const glow = glowRef.current;
    const glowMat = glowMatRef.current;
    if (!group || !halfA || !halfB || !glow || !glowMat) return;

    const p = scrollStore.current;
    if (p > 0.54) {
      group.visible = false;
      return;
    }
    group.visible = true;

    const t = clock.getElapsedTime();

    // 0.15 - 0.22: halves together, glow sprite breathes (scale 1 -> 1.6, opacity 0.2 -> 0.7)
    // 0.22 - 0.28: halves rotate about Y and move apart on Z by up to 0.012 m (+ subtle X split to reveal pale inside)
    const activeGlow = smootherstep(0.08, 0.16, p);
    const crack = smootherstep(0.22, 0.28, p);
    const afterGlowFade = 1 - smootherstep(0.32, 0.48, p);

    // Subtle heartbeat pulse during 0.15-0.22 when motion is allowed
    const pulse = scrollStore.reducedMotion
      ? 0.5
      : 0.5 + 0.5 * Math.sin(t * 3.4);

    let glowScale = 0.09;
    let glowOpacity = 0.12 * activeGlow;

    if (p >= 0.15 && p < 0.22) {
      const k = (p - 0.15) / 0.07;
      const breath = THREE.MathUtils.lerp(0.3, 1.0, k) * (0.75 + 0.25 * pulse);
      glowScale = 0.09 * THREE.MathUtils.lerp(1.0, 1.6, breath);
      glowOpacity = THREE.MathUtils.lerp(0.2, 0.7, breath);
    } else if (p >= 0.22 && p <= 0.32) {
      // Peak right around the crack at 0.25-0.26, then settle
      const peak = Math.sin(Math.min(1, (p - 0.22) / 0.1) * Math.PI);
      glowScale = 0.09 * (1.35 + 0.45 * peak);
      glowOpacity = 0.35 + 0.45 * peak;
    } else if (p > 0.32) {
      glowScale = 0.09 * (1.2 * afterGlowFade + 0.4);
      glowOpacity = 0.32 * afterGlowFade;
    }

    // Apply crack kinematics: half_a moves +Z & rotates +Y; half_b moves -Z & rotates -Y
    // Plus a small X tilt/spread so both pale inner caps face cleanly toward the camera at +Z
    halfA.position.set(crack * 0.008, 0, crack * 0.012);
    halfA.rotation.set(0, crack * 0.65, -crack * 0.18);

    halfB.position.set(-crack * 0.008, 0, -crack * 0.012);
    halfB.rotation.set(0, -crack * 0.55, crack * 0.18);

    // Subtle organic scale breath right before crack
    const preCrackBreath =
      p >= 0.15 && p <= 0.23 && !scrollStore.reducedMotion
        ? 1 + 0.035 * Math.sin(t * 3.4)
        : 1;
    const exitScale = p > 0.44 ? 1 - smootherstep(0.44, 0.54, p) : 1;
    group.scale.setScalar(preCrackBreath * exitScale);

    glow.scale.set(glowScale, glowScale, 1);
    glowMat.opacity = scrollStore.reducedMotion
      ? Math.min(0.45, glowOpacity)
      : glowOpacity;
  });

  return (
    <group ref={groupRef} position={position}>
      <mesh ref={halfARef} geometry={geoA} material={sharedMat} />
      <mesh ref={halfBRef} geometry={geoB} material={sharedMat} />
      <sprite ref={glowRef} position={[0, 0, -0.018]}>
        <spriteMaterial
          ref={glowMatRef}
          map={glowTex}
          color="#f2c46b"
          transparent
          opacity={0.2}
          depthWrite={false}
          blending={THREE.AdditiveBlending}
        />
      </sprite>
    </group>
  );
}

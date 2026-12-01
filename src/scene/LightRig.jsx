import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { scrollStore } from '../scroll/useScrollProgress.js';
import { findKeyframeBracket, smootherstep } from './growth.js';

export function LightRig({ keyframes }) {
  const { scene } = useThree();
  const ambientRef = useRef(null);
  const hemiRef = useRef(null);
  const sunRef = useRef(null);
  const rimRef = useRef(null);
  const undergroundFillRef = useRef(null);

  const parsed = useMemo(() => {
    return keyframes.map((k) => ({
      p: k.p,
      ambient: k.ambient,
      sun: k.sun,
      sunColor: new THREE.Color(k.sun_color),
      fogColor: new THREE.Color(k.fog),
    }));
  }, [keyframes]);

  const tmpSunColor = useMemo(() => new THREE.Color(), []);
  const tmpFogColor = useMemo(() => new THREE.Color(), []);
  const bgColor = useMemo(() => new THREE.Color('#1a120d'), []);

  useFrame(() => {
    const p = scrollStore.current;
    const { prev, next, t } = findKeyframeBracket(parsed, p);

    const ambientIntensity = THREE.MathUtils.lerp(prev.ambient, next.ambient, t);
    const sunIntensity = THREE.MathUtils.lerp(prev.sun, next.sun, t);
    tmpSunColor.copy(prev.sunColor).lerp(next.sunColor, t);
    tmpFogColor.copy(prev.fogColor).lerp(next.fogColor, t);

    if (ambientRef.current) {
      ambientRef.current.intensity = ambientIntensity;
    }
    if (sunRef.current) {
      sunRef.current.intensity = sunIntensity;
      sunRef.current.color.copy(tmpSunColor);
    }

    // Studio hemisphere bounce light above ground so low-poly shadows stay lush & vibrant
    if (hemiRef.current) {
      const aboveGround = smootherstep(0.32, 0.56, p);
      hemiRef.current.intensity = 0.06 + 0.52 * aboveGround;
    }

    // Subtle rim light above ground to prevent flat/plasticky shading
    if (rimRef.current) {
      const aboveGround = smootherstep(0.32, 0.55, p);
      rimRef.current.intensity = 0.25 + 0.5 * aboveGround;
    }

    // Gentle warm pocket fill light underground so the soil cutaway & seed crack read clearly
    if (undergroundFillRef.current) {
      const underground = 1 - smootherstep(0.36, 0.52, p);
      undergroundFillRef.current.intensity = 0.75 * underground;
    }

    bgColor.copy(tmpFogColor);
    if (!scene.background || !scene.background.isColor) {
      scene.background = bgColor.clone();
    } else {
      scene.background.copy(bgColor);
    }

    // Fog distance profile: intimate underground, clear mid-ground, atmospheric forest at end
    let fogNear = 2.5;
    let fogFar = 14;
    if (p < 0.35) {
      const k = smootherstep(0.0, 0.35, p);
      fogNear = THREE.MathUtils.lerp(2.2, 1.4, k);
      fogFar = THREE.MathUtils.lerp(12.0, 8.5, k);
    } else if (p < 0.75) {
      const k = smootherstep(0.35, 0.75, p);
      fogNear = THREE.MathUtils.lerp(1.8, 8.0, k);
      fogFar = THREE.MathUtils.lerp(16.0, 56.0, k);
    } else {
      const k = smootherstep(0.75, 1.0, p);
      fogNear = THREE.MathUtils.lerp(8.0, 14.0, k);
      fogFar = THREE.MathUtils.lerp(56.0, 44.0, k);
    }

    if (!scene.fog || !scene.fog.isFog) {
      scene.fog = new THREE.Fog(tmpFogColor.getHex(), fogNear, fogFar);
    } else {
      scene.fog.color.copy(tmpFogColor);
      scene.fog.near = fogNear;
      scene.fog.far = fogFar;
    }
  });

  return (
    <>
      <ambientLight ref={ambientRef} intensity={0.15} color="#fff5e8" />
      <hemisphereLight
        ref={hemiRef}
        args={['#d4eeff', '#2b4a26', 0.06]}
      />
      <directionalLight
        ref={sunRef}
        position={[12, 18, 9]}
        intensity={0}
        color="#ffd9a0"
      />
      <directionalLight
        ref={rimRef}
        position={[-10, 8, -14]}
        intensity={0.25}
        color="#cbe4ff"
      />
      <pointLight
        ref={undergroundFillRef}
        position={[0.15, -1.05, 1.15]}
        distance={5.5}
        decay={2}
        intensity={0.75}
        color="#ffd296"
      />
    </>
  );
}

import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getFlatMaterial } from './assets.js';
import { growth, smootherstep } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';

/**
 * Meadow Butterflies (Stages 4-6): fluttering faceted wings hovering near the hero plant & patch.
 */
const BUTTERFLY_CONFIGS = [
  { cx: 0.35, cz: 0.25, rx: 0.55, rz: 0.45, y: 0.72, speed: 0.9, phase: 0.0, color: '#facc15' },
  { cx: -0.45, cz: 0.6, rx: 0.7, rz: 0.5, y: 0.58, speed: 1.15, phase: 1.6, color: '#38bdf8' },
  { cx: 0.9, cz: -0.5, rx: 0.8, rz: 0.65, y: 0.85, speed: 0.85, phase: 3.1, color: '#fb923c' },
  { cx: -1.1, cz: -0.4, rx: 0.9, rz: 0.7, y: 0.68, speed: 1.05, phase: 4.5, color: '#fde047' },
  { cx: 1.4, cz: 1.1, rx: 0.85, rz: 0.6, y: 0.95, speed: 0.95, phase: 2.3, color: '#60a5fa' },
];

function Butterfly({ cfg }) {
  const rootRef = useRef(null);
  const leftWingRef = useRef(null);
  const rightWingRef = useRef(null);

  const wingMat = useMemo(
    () => getFlatMaterial(cfg.color, { roughness: 0.45, side: THREE.DoubleSide }),
    [cfg.color]
  );
  const bodyMat = useMemo(() => getFlatMaterial('#231d19'), []);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    if (!root) return;
    const p = scrollStore.current;
    const vis = smootherstep(0.49, 0.57, p);
    if (vis <= 0.01 || scrollStore.reducedMotion) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.setScalar(vis);

    const t = clock.getElapsedTime() * cfg.speed + cfg.phase;
    const x = cfg.cx + Math.sin(t) * cfg.rx;
    const z = cfg.cz + Math.sin(t * 2) * 0.5 * cfg.rz;
    const y = cfg.y + Math.sin(t * 2.7) * 0.16;

    const dx = Math.cos(t) * cfg.rx;
    const dz = Math.cos(t * 2) * cfg.rz;
    root.position.set(x, y, z);
    root.rotation.y = Math.atan2(dx, dz);

    const flap = Math.sin(clock.getElapsedTime() * 17 + cfg.phase * 3) * 0.95;
    if (leftWingRef.current) leftWingRef.current.rotation.z = flap;
    if (rightWingRef.current) rightWingRef.current.rotation.z = -flap;
  });

  return (
    <group ref={rootRef} visible={false}>
      <mesh material={bodyMat} rotation={[Math.PI / 2, 0, 0]}>
        <cylinderGeometry args={[0.006, 0.004, 0.055, 5]} />
      </mesh>
      <group ref={leftWingRef} position={[-0.004, 0, 0]}>
        <mesh position={[-0.032, 0, 0.008]} rotation={[-Math.PI / 2, 0, 0]} material={wingMat}>
          <circleGeometry args={[0.034, 4]} />
        </mesh>
        <mesh position={[-0.022, 0, -0.02]} rotation={[-Math.PI / 2, 0, 0]} material={wingMat}>
          <circleGeometry args={[0.022, 4]} />
        </mesh>
      </group>
      <group ref={rightWingRef} position={[0.004, 0, 0]}>
        <mesh position={[0.032, 0, 0.008]} rotation={[-Math.PI / 2, 0, 0]} material={wingMat}>
          <circleGeometry args={[0.034, 4]} />
        </mesh>
        <mesh position={[0.022, 0, -0.02]} rotation={[-Math.PI / 2, 0, 0]} material={wingMat}>
          <circleGeometry args={[0.022, 4]} />
        </mesh>
      </group>
    </group>
  );
}

export function MeadowButterflies() {
  return (
    <group>
      {BUTTERFLY_CONFIGS.map((cfg, i) => (
        <Butterfly key={i} cfg={cfg} />
      ))}
    </group>
  );
}

/**
 * Low-Poly Articulated Deer (Stag with antlers or Doe) walking & grazing along a meadow loop.
 */
function LowPolyDeer({ cx, cz, rx, rz, speed, phase, scale = 1, hasAntlers = false, growStart = 0.74, growEnd = 0.84 }) {
  const rootRef = useRef(null);
  const neckRef = useRef(null);
  const legFL = useRef(null);
  const legFR = useRef(null);
  const legBL = useRef(null);
  const legBR = useRef(null);

  const coatMat = useMemo(() => getFlatMaterial(hasAntlers ? '#a66b3c' : '#be814c'), [hasAntlers]);
  const bellyMat = useMemo(() => getFlatMaterial('#e9d9be'), []);
  const darkMat = useMemo(() => getFlatMaterial('#3c2618'), []);
  const antlerMat = useMemo(() => getFlatMaterial('#d8c7a3'), []);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    if (!root) return;

    const p = scrollStore.current;
    const g = growth(p, growStart, growEnd, false);
    if (g <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.setScalar(scale * g);

    const t = scrollStore.reducedMotion ? phase : clock.getElapsedTime() * speed + phase;
    // Smooth walking cycle with periodic gentle grazing pauses
    const cycle = t % 12;
    const grazing = !scrollStore.reducedMotion && cycle > 8.2 && cycle < 11.2;
    const walkPhase = grazing ? 8.2 : cycle > 11.2 ? cycle - 3.0 : cycle;
    const angle = walkPhase * 0.42 + phase;

    const x = cx + Math.cos(angle) * rx;
    const z = cz + Math.sin(angle) * rz;
    const dx = -Math.sin(angle) * rx;
    const dz = Math.cos(angle) * rz;

    root.position.set(x, 0, z);
    root.rotation.y = Math.atan2(dx, dz);

    const stride = scrollStore.reducedMotion || grazing ? 0 : Math.sin(clock.getElapsedTime() * 5.2 + phase) * 0.42;
    if (legFL.current) legFL.current.rotation.x = stride;
    if (legBR.current) legBR.current.rotation.x = stride;
    if (legFR.current) legFR.current.rotation.x = -stride;
    if (legBL.current) legBL.current.rotation.x = -stride;

    if (neckRef.current) {
      const targetPitch = grazing ? 0.92 + Math.sin(clock.getElapsedTime() * 3.5) * 0.08 : -0.18;
      neckRef.current.rotation.x = THREE.MathUtils.lerp(neckRef.current.rotation.x, targetPitch, 0.08);
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      {/* Sculpted torso */}
      <mesh position={[0, 0.82, 0]} material={coatMat}>
        <boxGeometry args={[0.34, 0.34, 0.88]} />
      </mesh>
      <mesh position={[0, 0.72, 0.02]} material={bellyMat}>
        <boxGeometry args={[0.26, 0.14, 0.72]} />
      </mesh>
      {/* Tail */}
      <mesh position={[0, 0.9, -0.46]} rotation={[-0.5, 0, 0]} material={bellyMat}>
        <coneGeometry args={[0.07, 0.18, 5]} />
      </mesh>

      {/* Neck & Head pivot */}
      <group ref={neckRef} position={[0, 0.92, 0.36]} rotation={[-0.18, 0, 0]}>
        <mesh position={[0, 0.24, 0.06]} rotation={[0.25, 0, 0]} material={coatMat}>
          <cylinderGeometry args={[0.085, 0.12, 0.52, 6]} />
        </mesh>
        {/* Head */}
        <mesh position={[0, 0.5, 0.18]} rotation={[0.2, 0, 0]} material={coatMat}>
          <boxGeometry args={[0.16, 0.16, 0.3]} />
        </mesh>
        {/* Snout */}
        <mesh position={[0, 0.47, 0.35]} material={darkMat}>
          <boxGeometry args={[0.09, 0.08, 0.08]} />
        </mesh>
        {/* Ears */}
        <mesh position={[-0.11, 0.59, 0.08]} rotation={[0, 0, 0.55]} material={coatMat}>
          <coneGeometry args={[0.045, 0.15, 4]} />
        </mesh>
        <mesh position={[0.11, 0.59, 0.08]} rotation={[0, 0, -0.55]} material={coatMat}>
          <coneGeometry args={[0.045, 0.15, 4]} />
        </mesh>
        {/* Branching low-poly antlers on stag */}
        {hasAntlers && (
          <group position={[0, 0.6, 0.12]}>
            <mesh position={[-0.08, 0.16, -0.02]} rotation={[-0.2, 0, 0.42]} material={antlerMat}>
              <cylinderGeometry args={[0.014, 0.022, 0.36, 5]} />
            </mesh>
            <mesh position={[-0.17, 0.28, 0.06]} rotation={[0.45, 0, 0.6]} material={antlerMat}>
              <cylinderGeometry args={[0.01, 0.015, 0.2, 5]} />
            </mesh>
            <mesh position={[0.08, 0.16, -0.02]} rotation={[-0.2, 0, -0.42]} material={antlerMat}>
              <cylinderGeometry args={[0.014, 0.022, 0.36, 5]} />
            </mesh>
            <mesh position={[0.17, 0.28, 0.06]} rotation={[0.45, 0, -0.6]} material={antlerMat}>
              <cylinderGeometry args={[0.01, 0.015, 0.2, 5]} />
            </mesh>
          </group>
        )}
      </group>

      {/* Articulated 4 legs */}
      <group ref={legFL} position={[-0.11, 0.68, 0.3]}>
        <mesh position={[0, -0.34, 0]} material={coatMat}>
          <cylinderGeometry args={[0.042, 0.028, 0.68, 5]} />
        </mesh>
        <mesh position={[0, -0.66, 0]} material={darkMat}>
          <boxGeometry args={[0.055, 0.06, 0.07]} />
        </mesh>
      </group>
      <group ref={legFR} position={[0.11, 0.68, 0.3]}>
        <mesh position={[0, -0.34, 0]} material={coatMat}>
          <cylinderGeometry args={[0.042, 0.028, 0.68, 5]} />
        </mesh>
        <mesh position={[0, -0.66, 0]} material={darkMat}>
          <boxGeometry args={[0.055, 0.06, 0.07]} />
        </mesh>
      </group>
      <group ref={legBL} position={[-0.11, 0.68, -0.3]}>
        <mesh position={[0, -0.34, 0]} material={coatMat}>
          <cylinderGeometry args={[0.046, 0.028, 0.68, 5]} />
        </mesh>
        <mesh position={[0, -0.66, 0]} material={darkMat}>
          <boxGeometry args={[0.055, 0.06, 0.07]} />
        </mesh>
      </group>
      <group ref={legBR} position={[0.11, 0.68, -0.3]}>
        <mesh position={[0, -0.34, 0]} material={coatMat}>
          <cylinderGeometry args={[0.046, 0.028, 0.68, 5]} />
        </mesh>
        <mesh position={[0, -0.66, 0]} material={darkMat}>
          <boxGeometry args={[0.055, 0.06, 0.07]} />
        </mesh>
      </group>
    </group>
  );
}

/**
 * Playful Low-Poly Fox trotting around the glade perimeter with wagging bushy tail.
 */
function LowPolyFox({ cx, cz, rx, rz, speed, phase, growStart = 0.72, growEnd = 0.82 }) {
  const rootRef = useRef(null);
  const tailRef = useRef(null);
  const legFL = useRef(null);
  const legFR = useRef(null);
  const legBL = useRef(null);
  const legBR = useRef(null);

  const orangeMat = useMemo(() => getFlatMaterial('#df6522'), []);
  const whiteMat = useMemo(() => getFlatMaterial('#f5efe6'), []);
  const darkMat = useMemo(() => getFlatMaterial('#2b201b'), []);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    if (!root) return;
    const p = scrollStore.current;
    const g = growth(p, growStart, growEnd, false);
    if (g <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.setScalar(g);

    const t = scrollStore.reducedMotion ? phase : clock.getElapsedTime() * speed + phase;
    const x = cx + Math.cos(t) * rx;
    const z = cz + Math.sin(t) * rz;
    const dx = -Math.sin(t) * rx;
    const dz = Math.cos(t) * rz;

    const bounce = scrollStore.reducedMotion ? 0 : Math.abs(Math.sin(clock.getElapsedTime() * 8 + phase)) * 0.035;
    root.position.set(x, bounce, z);
    root.rotation.y = Math.atan2(dx, dz);

    const stride = scrollStore.reducedMotion ? 0 : Math.sin(clock.getElapsedTime() * 8 + phase) * 0.55;
    if (legFL.current) legFL.current.rotation.x = stride;
    if (legBR.current) legBR.current.rotation.x = stride;
    if (legFR.current) legFR.current.rotation.x = -stride;
    if (legBL.current) legBL.current.rotation.x = -stride;
    if (tailRef.current) {
      tailRef.current.rotation.y = scrollStore.reducedMotion ? 0 : Math.sin(clock.getElapsedTime() * 6 + phase) * 0.35;
    }
  });

  return (
    <group ref={rootRef} visible={false}>
      {/* Torso */}
      <mesh position={[0, 0.36, 0]} material={orangeMat}>
        <boxGeometry args={[0.22, 0.2, 0.54]} />
      </mesh>
      <mesh position={[0, 0.32, 0.22]} material={whiteMat}>
        <boxGeometry args={[0.18, 0.16, 0.16]} />
      </mesh>
      {/* Head + pointed snout + ears */}
      <mesh position={[0, 0.48, 0.32]} material={orangeMat}>
        <boxGeometry args={[0.2, 0.18, 0.22]} />
      </mesh>
      <mesh position={[0, 0.44, 0.46]} rotation={[Math.PI / 2, 0, 0]} material={whiteMat}>
        <coneGeometry args={[0.075, 0.16, 4]} />
      </mesh>
      <mesh position={[0, 0.45, 0.55]} material={darkMat}>
        <boxGeometry args={[0.04, 0.04, 0.04]} />
      </mesh>
      <mesh position={[-0.075, 0.61, 0.28]} material={darkMat}>
        <coneGeometry args={[0.045, 0.12, 4]} />
      </mesh>
      <mesh position={[0.075, 0.61, 0.28]} material={darkMat}>
        <coneGeometry args={[0.045, 0.12, 4]} />
      </mesh>
      {/* Bushy tail */}
      <group ref={tailRef} position={[0, 0.38, -0.26]}>
        <mesh position={[0, 0.06, -0.18]} rotation={[-1.15, 0, 0]} material={orangeMat}>
          <coneGeometry args={[0.11, 0.38, 6]} />
        </mesh>
        <mesh position={[0, 0.12, -0.34]} rotation={[-1.15, 0, 0]} material={whiteMat}>
          <coneGeometry args={[0.075, 0.18, 5]} />
        </mesh>
      </group>
      {/* 4 dark-socked legs */}
      {[
        [legFL, -0.075, 0.18],
        [legFR, 0.075, 0.18],
        [legBL, -0.075, -0.18],
        [legBR, 0.075, -0.18],
      ].map(([ref, lx, lz], idx) => (
        <group key={idx} ref={ref} position={[lx, 0.28, lz]}>
          <mesh position={[0, -0.14, 0]} material={darkMat}>
            <cylinderGeometry args={[0.028, 0.022, 0.28, 5]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Soaring Low-Poly Forest Bird circling over the canopy and village roofs.
 */
const BIRD_CONFIGS = [
  { cx: 2, cz: 3, r: 9.5, y: 9.2, speed: 0.34, phase: 0.0, scale: 1.05 },
  { cx: 2.5, cz: 3.4, r: 10.6, y: 9.7, speed: 0.34, phase: 0.22, scale: 0.9 },
  { cx: 1.5, cz: 2.6, r: 8.6, y: 8.9, speed: 0.34, phase: 0.44, scale: 0.95 },
  { cx: 5.5, cz: 6.5, r: 7.2, y: 8.1, speed: 0.42, phase: 2.1, scale: 0.88 },
  { cx: 5.8, cz: 6.1, r: 8.1, y: 8.5, speed: 0.42, phase: 2.35, scale: 0.82 },
  { cx: -3.5, cz: 2.0, r: 12.0, y: 11.4, speed: 0.28, phase: 4.0, scale: 1.1 },
  { cx: -3.0, cz: 2.4, r: 13.0, y: 11.9, speed: 0.28, phase: 4.25, scale: 0.95 },
  { cx: 6.2, cz: 7.4, r: 5.4, y: 7.4, speed: 0.48, phase: 5.1, scale: 0.8 },
];

function SoaringBird({ cfg }) {
  const rootRef = useRef(null);
  const lwRef = useRef(null);
  const rwRef = useRef(null);

  const bodyMat = useMemo(() => getFlatMaterial('#f8fafc', { roughness: 0.6 }), []);
  const wingTipMat = useMemo(() => getFlatMaterial('#475569', { roughness: 0.65 }), []);

  useFrame(({ clock }) => {
    const root = rootRef.current;
    if (!root) return;
    const p = scrollStore.current;
    const vis = smootherstep(0.74, 0.86, p);
    if (vis <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.setScalar(cfg.scale * vis);

    const t = scrollStore.reducedMotion ? cfg.phase : clock.getElapsedTime() * cfg.speed + cfg.phase;
    const x = cfg.cx + Math.cos(t) * cfg.r;
    const z = cfg.cz + Math.sin(t) * cfg.r;
    const y = cfg.y + Math.sin(t * 2.2) * 0.65;
    const dx = -Math.sin(t) * cfg.r;
    const dz = Math.cos(t) * cfg.r;

    root.position.set(x, y, z);
    root.rotation.set(0, Math.atan2(dx, dz), -0.22); // subtle inward bank

    const flap = scrollStore.reducedMotion
      ? 0.15
      : Math.sin(clock.getElapsedTime() * 6.8 + cfg.phase * 4) * 0.58;
    if (lwRef.current) lwRef.current.rotation.z = flap;
    if (rwRef.current) rwRef.current.rotation.z = -flap;
  });

  return (
    <group ref={rootRef} visible={false}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={bodyMat}>
        <coneGeometry args={[0.075, 0.44, 5]} />
      </mesh>
      <group ref={lwRef} position={[-0.04, 0.02, 0.02]}>
        <mesh position={[-0.22, 0, -0.02]} material={bodyMat}>
          <boxGeometry args={[0.42, 0.025, 0.16]} />
        </mesh>
        <mesh position={[-0.46, 0, -0.06]} material={wingTipMat}>
          <boxGeometry args={[0.16, 0.02, 0.11]} />
        </mesh>
      </group>
      <group ref={rwRef} position={[0.04, 0.02, 0.02]}>
        <mesh position={[0.22, 0, -0.02]} material={bodyMat}>
          <boxGeometry args={[0.42, 0.025, 0.16]} />
        </mesh>
        <mesh position={[0.46, 0, -0.06]} material={wingTipMat}>
          <boxGeometry args={[0.16, 0.02, 0.11]} />
        </mesh>
      </group>
    </group>
  );
}

export function ForestWildlife({ lowPerf = false }) {
  const birds = lowPerf ? BIRD_CONFIGS.slice(0, 5) : BIRD_CONFIGS;
  return (
    <group>
      {/* 3 Low-Poly Deer (1 Stag + 2 Does) */}
      <LowPolyDeer cx={-4.6} cz={5.2} rx={2.4} rz={1.9} speed={0.48} phase={0.3} scale={1.12} hasAntlers />
      <LowPolyDeer cx={-3.4} cz={6.8} rx={2.0} rz={1.6} speed={0.45} phase={2.1} scale={0.96} />
      <LowPolyDeer cx={0.8} cz={11.8} rx={2.6} rz={1.8} speed={0.42} phase={4.2} scale={1.02} />

      {/* 2 Playful Low-Poly Foxes */}
      <LowPolyFox cx={1.6} cz={4.8} rx={1.9} rz={1.5} speed={0.62} phase={0.9} />
      {!lowPerf && <LowPolyFox cx={10.8} cz={4.2} rx={2.1} rz={1.7} speed={0.58} phase={3.5} />}

      {/* Soaring Low-Poly Forest Birds */}
      {birds.map((cfg, i) => (
        <SoaringBird key={i} cfg={cfg} />
      ))}
    </group>
  );
}

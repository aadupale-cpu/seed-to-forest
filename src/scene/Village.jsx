import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { getFlatMaterial } from './assets.js';
import { growth } from './growth.js';
import { scrollStore } from '../scroll/useScrollProgress.js';
import { useCreatureDrag } from './creatureInteraction.js';

const VILLAGER_HITBOX_MAT = new THREE.MeshBasicMaterial({
  transparent: true,
  opacity: 0,
  depthWrite: false,
});
const _localDrop = new THREE.Vector3();

// Glade coordinates kept in sync with Forest.jsx clearing exclusion
export const VILLAGE_CENTER = [6.2, 0, 7.6];
export const VILLAGE_CLEAR_RADIUS = 6.2;

/**
 * Low-Poly Cozy Cottage with timber framing, stone plinth, pitched roof,
 * glowing amber windows, stone chimney, and gently rising low-poly smoke puffs.
 */
function LowPolyCottage({
  position,
  rotationY = 0,
  scale = 1,
  roofColor = '#b95035',
  wallColor = '#efe4ce',
  hasSmoke = true,
  smokePhase = 0,
}) {
  const smokeRefs = [useRef(null), useRef(null), useRef(null)];

  const wallMat = useMemo(() => getFlatMaterial(wallColor, { roughness: 0.88 }), [wallColor]);
  const roofMat = useMemo(() => getFlatMaterial(roofColor, { roughness: 0.82 }), [roofColor]);
  const woodMat = useMemo(() => getFlatMaterial('#5c3d28', { roughness: 0.85 }), []);
  const stoneMat = useMemo(() => getFlatMaterial('#817f78', { roughness: 0.92 }), []);
  const windowMat = useMemo(
    () =>
      getFlatMaterial('#ffd27d', {
        roughness: 0.3,
        emissive: '#ffaa3b',
        emissiveIntensity: 0.85,
      }),
    []
  );
  const smokeMat = useMemo(() => getFlatMaterial('#eef3f0', { roughness: 0.95 }), []);

  useFrame(({ clock }) => {
    if (!hasSmoke) return;
    const t = scrollStore.reducedMotion ? 0.5 : clock.getElapsedTime() * 0.45 + smokePhase;
    for (let i = 0; i < smokeRefs.length; i++) {
      const puff = smokeRefs[i].current;
      if (!puff) continue;
      const life = (t + i / smokeRefs.length) % 1;
      puff.position.set(
        0.58 + Math.sin(life * 4 + smokePhase) * 0.14 * life,
        2.55 + life * 1.45,
        -0.32 + Math.cos(life * 3 + smokePhase) * 0.12 * life
      );
      const s = Math.sin(life * Math.PI) * (0.22 + life * 0.24);
      puff.scale.setScalar(Math.max(0.01, s));
    }
  });

  return (
    <group position={position} rotation={[0, rotationY, 0]} scale={scale}>
      {/* Stone foundation */}
      <mesh position={[0, 0.14, 0]} material={stoneMat}>
        <boxGeometry args={[2.16, 0.28, 1.76]} />
      </mesh>
      {/* Plaster walls */}
      <mesh position={[0, 0.86, 0]} material={wallMat}>
        <boxGeometry args={[2.0, 1.18, 1.6]} />
      </mesh>
      {/* Timber corner posts */}
      {[
        [-0.98, -0.78],
        [0.98, -0.78],
        [-0.98, 0.78],
        [0.98, 0.78],
      ].map(([cx, cz], i) => (
        <mesh key={i} position={[cx, 0.86, cz]} material={woodMat}>
          <boxGeometry args={[0.12, 1.22, 0.12]} />
        </mesh>
      ))}
      {/* Horizontal timber beam */}
      <mesh position={[0, 1.43, 0]} material={woodMat}>
        <boxGeometry args={[2.08, 0.1, 1.68]} />
      </mesh>
      {/* Steep faceted pitched roof (4-sided pyramid stretched cleanly via rotation) */}
      <mesh position={[0, 1.98, 0]} rotation={[0, Math.PI / 4, 0]} scale={[1.15, 1, 0.94]} material={roofMat}>
        <coneGeometry args={[1.55, 1.15, 4]} />
      </mesh>
      {/* Door + awning */}
      <mesh position={[0, 0.62, 0.81]} material={woodMat}>
        <boxGeometry args={[0.42, 0.76, 0.06]} />
      </mesh>
      <mesh position={[0, 1.05, 0.92]} rotation={[0.25, 0, 0]} material={roofMat}>
        <boxGeometry args={[0.64, 0.08, 0.3]} />
      </mesh>
      {/* Warm glowing windows */}
      <mesh position={[-0.58, 0.88, 0.81]} material={windowMat}>
        <boxGeometry args={[0.32, 0.32, 0.05]} />
      </mesh>
      <mesh position={[0.58, 0.88, 0.81]} material={windowMat}>
        <boxGeometry args={[0.32, 0.32, 0.05]} />
      </mesh>
      <mesh position={[1.01, 0.88, 0]} material={windowMat}>
        <boxGeometry args={[0.05, 0.32, 0.36]} />
      </mesh>
      {/* Stone chimney */}
      <mesh position={[0.58, 2.02, -0.32]} material={stoneMat}>
        <boxGeometry args={[0.32, 0.92, 0.32]} />
      </mesh>
      {/* Rising low-poly smoke puffs */}
      {hasSmoke &&
        smokeRefs.map((ref, i) => (
          <mesh key={i} ref={ref} position={[0.58, 2.6, -0.32]} material={smokeMat}>
            <dodecahedronGeometry args={[0.42, 0]} />
          </mesh>
        ))}
    </group>
  );
}

/**
 * Flickering Low-Poly Village Campfire surrounded by stones and timber log benches.
 */
function VillageCampfire({ position }) {
  const flameOuterRef = useRef(null);
  const flameInnerRef = useRef(null);
  const lightRef = useRef(null);

  const stoneMat = useMemo(() => getFlatMaterial('#7b7973'), []);
  const logMat = useMemo(() => getFlatMaterial('#5b3c26'), []);
  const fireOuterMat = useMemo(
    () => getFlatMaterial('#ff6b1a', { emissive: '#ff5500', emissiveIntensity: 1.1 }),
    []
  );
  const fireInnerMat = useMemo(
    () => getFlatMaterial('#ffd84d', { emissive: '#ffbb22', emissiveIntensity: 1.3 }),
    []
  );

  useFrame(({ clock }) => {
    if (scrollStore.reducedMotion) return;
    const t = clock.getElapsedTime();
    const flick = 0.9 + Math.sin(t * 11) * 0.12 + Math.cos(t * 17) * 0.08;
    if (flameOuterRef.current) {
      flameOuterRef.current.scale.set(1, flick, 1);
      flameOuterRef.current.rotation.y = t * 1.4;
    }
    if (flameInnerRef.current) {
      flameInnerRef.current.scale.set(1, 0.85 + flick * 0.25, 1);
      flameInnerRef.current.rotation.y = -t * 2.1;
    }
    if (lightRef.current) {
      lightRef.current.intensity = 1.6 * flick;
    }
  });

  return (
    <group position={position}>
      {/* Ring of 8 faceted stones */}
      {Array.from({ length: 8 }, (_, i) => {
        const a = (i / 8) * Math.PI * 2;
        return (
          <mesh key={i} position={[Math.cos(a) * 0.42, 0.08, Math.sin(a) * 0.42]} material={stoneMat}>
            <dodecahedronGeometry args={[0.13, 0]} />
          </mesh>
        );
      })}
      {/* Crossed firewood logs */}
      <mesh position={[0, 0.1, 0]} rotation={[0, 0.4, Math.PI / 2]} material={logMat}>
        <cylinderGeometry args={[0.055, 0.055, 0.65, 5]} />
      </mesh>
      <mesh position={[0, 0.12, 0]} rotation={[0, -0.7, Math.PI / 2]} material={logMat}>
        <cylinderGeometry args={[0.055, 0.055, 0.65, 5]} />
      </mesh>
      {/* Flames */}
      <mesh ref={flameOuterRef} position={[0, 0.34, 0]} material={fireOuterMat}>
        <coneGeometry args={[0.24, 0.56, 5]} />
      </mesh>
      <mesh ref={flameInnerRef} position={[0, 0.28, 0]} material={fireInnerMat}>
        <coneGeometry args={[0.13, 0.36, 5]} />
      </mesh>
      <pointLight ref={lightRef} position={[0, 0.8, 0]} color="#ff9f43" distance={8} decay={2} intensity={1.6} />

      {/* 2 Timber log benches */}
      <mesh position={[-1.05, 0.2, 0.35]} rotation={[0, 0.4, Math.PI / 2]} material={logMat}>
        <cylinderGeometry args={[0.14, 0.14, 1.1, 6]} />
      </mesh>
      <mesh position={[1.0, 0.2, -0.45]} rotation={[0, -0.5, Math.PI / 2]} material={logMat}>
        <cylinderGeometry args={[0.14, 0.14, 1.1, 6]} />
      </mesh>
    </group>
  );
}

/**
 * Stone Wishing Well + Market Stall + Garden Beds + Woodpile + Lanterns.
 */
function VillageProps() {
  const stoneMat = useMemo(() => getFlatMaterial('#88867f'), []);
  const woodMat = useMemo(() => getFlatMaterial('#63432c'), []);
  const roofMat = useMemo(() => getFlatMaterial('#46627a'), []);
  const awningA = useMemo(() => getFlatMaterial('#c94a38'), []);
  const awningB = useMemo(() => getFlatMaterial('#f3ead6'), []);
  const soilMat = useMemo(() => getFlatMaterial('#4d3422'), []);
  const cropMat = useMemo(() => getFlatMaterial('#65b84b'), []);
  const pumpkinMat = useMemo(() => getFlatMaterial('#e87a24'), []);
  const waterMat = useMemo(() => getFlatMaterial('#4fa6d8', { roughness: 0.25 }), []);
  const lanternMat = useMemo(
    () => getFlatMaterial('#ffe08a', { emissive: '#ffbb44', emissiveIntensity: 1.0 }),
    []
  );

  return (
    <group>
      {/* Stone Wishing Well at (-1.5, 0, -0.9) */}
      <group position={[-1.5, 0, -0.9]}>
        <mesh position={[0, 0.32, 0]} material={stoneMat}>
          <cylinderGeometry args={[0.52, 0.58, 0.64, 7]} />
        </mesh>
        <mesh position={[0, 0.62, 0]} material={waterMat}>
          <cylinderGeometry args={[0.42, 0.42, 0.04, 7]} />
        </mesh>
        <mesh position={[-0.44, 0.98, 0]} material={woodMat}>
          <boxGeometry args={[0.09, 1.05, 0.09]} />
        </mesh>
        <mesh position={[0.44, 0.98, 0]} material={woodMat}>
          <boxGeometry args={[0.09, 1.05, 0.09]} />
        </mesh>
        <mesh position={[0, 1.62, 0]} rotation={[0, Math.PI / 4, 0]} material={roofMat}>
          <coneGeometry args={[0.88, 0.56, 4]} />
        </mesh>
      </group>

      {/* Market Stall at (2.1, 0, -1.6) */}
      <group position={[2.1, 0, -1.6]} rotation={[0, -0.45, 0]}>
        <mesh position={[0, 0.42, 0]} material={woodMat}>
          <boxGeometry args={[1.7, 0.84, 0.72]} />
        </mesh>
        {[-0.78, 0.78].map((px, i) => (
          <mesh key={i} position={[px, 1.05, -0.3]} material={woodMat}>
            <boxGeometry args={[0.09, 1.4, 0.09]} />
          </mesh>
        ))}
        {/* Striped awning */}
        {[-0.64, -0.32, 0, 0.32, 0.64].map((sx, i) => (
          <mesh key={i} position={[sx, 1.72, 0.04]} rotation={[0.25, 0, 0]} material={i % 2 === 0 ? awningA : awningB}>
            <boxGeometry args={[0.32, 0.07, 1.08]} />
          </mesh>
        ))}
        {/* Harvest produce & crates on counter */}
        <mesh position={[-0.45, 0.94, 0.08]} material={pumpkinMat}>
          <dodecahedronGeometry args={[0.14, 0]} />
        </mesh>
        <mesh position={[-0.18, 0.92, 0.1]} material={pumpkinMat}>
          <dodecahedronGeometry args={[0.11, 0]} />
        </mesh>
        <mesh position={[0.38, 0.96, 0]} material={cropMat}>
          <dodecahedronGeometry args={[0.15, 0]} />
        </mesh>
      </group>

      {/* Raised Vegetable Garden Beds at (-2.4, 0, 1.9) */}
      <group position={[-2.4, 0, 1.9]} rotation={[0, 0.25, 0]}>
        {[0, 1.05].map((zOff, bi) => (
          <group key={bi} position={[0, 0, zOff]}>
            <mesh position={[0, 0.14, 0]} material={woodMat}>
              <boxGeometry args={[1.9, 0.28, 0.78]} />
            </mesh>
            <mesh position={[0, 0.25, 0]} material={soilMat}>
              <boxGeometry args={[1.74, 0.08, 0.64]} />
            </mesh>
            {[-0.58, -0.18, 0.22, 0.58].map((cx, ci) => (
              <mesh
                key={ci}
                position={[cx, 0.36, (ci % 2 === 0 ? -0.1 : 0.1)]}
                material={ci % 3 === 0 ? pumpkinMat : cropMat}
              >
                <dodecahedronGeometry args={[0.14, 0]} />
              </mesh>
            ))}
          </group>
        ))}
      </group>

      {/* Woodchopping Stump & Log Pile at (2.8, 0, 1.9) */}
      <group position={[2.8, 0, 1.9]}>
        <mesh position={[0, 0.26, 0]} material={woodMat}>
          <cylinderGeometry args={[0.22, 0.26, 0.52, 7]} />
        </mesh>
        {/* Stacked logs */}
        {[
          [0.65, 0.1, -0.15],
          [0.65, 0.1, 0.08],
          [0.65, 0.1, 0.31],
          [0.65, 0.28, -0.04],
          [0.65, 0.28, 0.19],
        ].map(([lx, ly, lz], i) => (
          <mesh key={i} position={[lx, ly, lz]} rotation={[0, 0, Math.PI / 2]} material={woodMat}>
            <cylinderGeometry args={[0.1, 0.1, 0.72, 6]} />
          </mesh>
        ))}
      </group>

      {/* 3 Warm Village Lantern Posts */}
      {[
        [-0.3, 2.9],
        [3.1, 0.2],
        [-3.4, -0.2],
      ].map(([lx, lz], i) => (
        <group key={i} position={[lx, 0, lz]}>
          <mesh position={[0, 0.95, 0]} material={woodMat}>
            <cylinderGeometry args={[0.045, 0.06, 1.9, 5]} />
          </mesh>
          <mesh position={[0.14, 1.85, 0]} material={woodMat}>
            <boxGeometry args={[0.34, 0.06, 0.06]} />
          </mesh>
          <mesh position={[0.26, 1.68, 0]} material={lanternMat}>
            <octahedronGeometry args={[0.12, 0]} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

/**
 * Articulated Low-Poly Villager supporting multiple animated activities:
 * 'chop' | 'water' | 'stroll' | 'carry' | 'chat' | 'wave'
 */
function LowPolyVillager({
  activity,
  position = [0, 0, 0],
  rotationY = 0,
  tunicColor = '#3b82f6',
  hatColor = '#8c6239',
  phase = 0,
  walkRadius = 2.0,
}) {
  const rootRef = useRef(null);
  const torsoRef = useRef(null);
  const headRef = useRef(null);
  const armLRef = useRef(null);
  const armRRef = useRef(null);
  const legLRef = useRef(null);
  const legRRef = useRef(null);

  const actClockRef = useRef(0);
  const strollCenterRef = useRef({ x: position[0], z: position[2] });
  const walkBackRef = useRef({ active: false, x: position[0], z: position[2] });

  const skinMat = useMemo(() => getFlatMaterial('#e8be9e'), []);
  const tunicMat = useMemo(() => getFlatMaterial(tunicColor), [tunicColor]);
  const pantsMat = useMemo(() => getFlatMaterial('#334155'), []);
  const hatMat = useMemo(() => getFlatMaterial(hatColor), [hatColor]);
  const toolMat = useMemo(() => getFlatMaterial('#78553a'), []);
  const steelMat = useMemo(() => getFlatMaterial('#cbd5e1', { roughness: 0.4, metalness: 0.45 }), []);
  const canMat = useMemo(() => getFlatMaterial('#38bdf8', { roughness: 0.45 }), []);

  const { bind, stepDrag } = useCreatureDrag({
    rootRef,
    liftHeight: 1.75,
    minHeight: 0.65,
    maxHeight: 12,
    maxRadius: 23,
    auraRadius: 0.72,
    isAirborne: false,
    dustScale: 0.95,
    onDropLanded: (worldPos) => {
      const root = rootRef.current;
      let lx = worldPos.x;
      let lz = worldPos.z;
      if (root?.parent) {
        _localDrop.copy(worldPos);
        root.parent.worldToLocal(_localDrop);
        lx = _localDrop.x;
        lz = _localDrop.z;
      }

      if (activity === 'stroll') {
        const t = scrollStore.reducedMotion ? phase : actClockRef.current + phase;
        const ang = t * 0.45;
        strollCenterRef.current.x = lx - Math.cos(ang) * walkRadius;
        strollCenterRef.current.z = lz - Math.sin(ang) * (walkRadius * 0.78);
        walkBackRef.current.active = false;
      } else {
        walkBackRef.current.active = true;
        walkBackRef.current.x = lx;
        walkBackRef.current.z = lz;
      }
    },
  });

  useFrame(({ clock }, rawDelta) => {
    const root = rootRef.current;
    if (!root) return;

    const dt = Math.min(rawDelta, 0.05);
    const drag = stepDrag(dt);
    root.scale.set(drag.squashXZ, drag.squashY, drag.squashXZ);

    if (drag.mode === 'grabbed' || drag.mode === 'falling') {
      const gt = drag.grabTime;
      const isGrabbed = drag.mode === 'grabbed';

      // Dangling helplessly in the hand of god
      root.rotation.x = drag.swingX;
      root.rotation.z = drag.swingZ;
      if (isGrabbed) {
        root.rotation.y += Math.sin(gt * 4.4) * dt * 1.7;
      }

      // Both arms thrown overhead waving wildly in panic & cosmic awe
      const wave = Math.sin(gt * 18 + phase) * 0.42;
      if (armLRef.current) {
        armLRef.current.rotation.x = -2.85 + Math.cos(gt * 14) * 0.22;
        armLRef.current.rotation.z = 0.42 + wave;
      }
      if (armRRef.current) {
        armRRef.current.rotation.x = -2.85 - Math.cos(gt * 14) * 0.22;
        armRRef.current.rotation.z = -0.42 - wave;
      }

      // Frantic mid-air kicking legs
      const kick = Math.sin(gt * 24 + phase) * 0.85;
      if (legLRef.current) legLRef.current.rotation.x = kick;
      if (legRRef.current) legRRef.current.rotation.x = -kick;

      // Head tilted upward looking at the sky, darting left & right
      if (torsoRef.current) {
        torsoRef.current.rotation.x = Math.sin(gt * 11) * 0.12;
      }
      if (headRef.current) {
        headRef.current.rotation.x = -0.45;
        headRef.current.rotation.y = Math.sin(gt * 13 + phase) * 0.62;
      }
      return;
    }

    if (drag.mode === 'recovering') {
      const rp = drag.recoverProgress;
      const shake = Math.sin(rp * Math.PI * 5) * (1 - rp);
      root.rotation.x = drag.swingX;
      root.rotation.z = shake * 0.2;

      if (legLRef.current) legLRef.current.rotation.x = THREE.MathUtils.lerp(legLRef.current.rotation.x, 0, 0.25);
      if (legRRef.current) legRRef.current.rotation.x = THREE.MathUtils.lerp(legRRef.current.rotation.x, 0, 0.25);
      if (armLRef.current) {
        armLRef.current.rotation.x = THREE.MathUtils.lerp(armLRef.current.rotation.x, -0.35, 0.16);
        armLRef.current.rotation.z = THREE.MathUtils.lerp(armLRef.current.rotation.z, 0, 0.2);
      }
      if (armRRef.current) {
        armRRef.current.rotation.x = THREE.MathUtils.lerp(armRRef.current.rotation.x, -0.35, 0.16);
        armRRef.current.rotation.z = THREE.MathUtils.lerp(armRRef.current.rotation.z, 0, 0.2);
      }
      if (torsoRef.current) {
        torsoRef.current.rotation.x = THREE.MathUtils.lerp(torsoRef.current.rotation.x, 0, 0.2);
      }
      if (headRef.current) {
        headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0, 0.18);
        headRef.current.rotation.y = shake * 0.58;
      }
      return;
    }

    // Reset arm Z & head X after drag recovery
    if (armLRef.current) armLRef.current.rotation.z = THREE.MathUtils.lerp(armLRef.current.rotation.z, 0, 0.2);
    if (activity !== 'wave' && armRRef.current) {
      armRRef.current.rotation.z = THREE.MathUtils.lerp(armRRef.current.rotation.z, 0, 0.2);
    }
    if (headRef.current) headRef.current.rotation.x = THREE.MathUtils.lerp(headRef.current.rotation.x, 0, 0.2);

    if (!scrollStore.reducedMotion) {
      actClockRef.current += dt;
    }
    const t = scrollStore.reducedMotion ? phase : actClockRef.current + phase;

    // If dropped away from their post, casually walk back on foot and resume their life!
    if (walkBackRef.current.active) {
      let targetX = position[0];
      let targetZ = position[2];
      if (activity === 'carry') {
        const u = 0.5 + 0.5 * Math.sin(t * 0.52);
        targetX = THREE.MathUtils.lerp(-1.6, 1.5, u);
        targetZ = THREE.MathUtils.lerp(1.5, -0.9, u);
      }
      const dx = targetX - walkBackRef.current.x;
      const dz = targetZ - walkBackRef.current.z;
      const dist = Math.hypot(dx, dz);

      if (dist <= 0.16) {
        walkBackRef.current.active = false;
      } else {
        const walkSpeed = 1.65;
        const step = Math.min(dist, walkSpeed * dt);
        walkBackRef.current.x += (dx / dist) * step;
        walkBackRef.current.z += (dz / dist) * step;

        const bob = Math.abs(Math.sin(clock.getElapsedTime() * 8.5 + phase)) * 0.04;
        root.position.set(walkBackRef.current.x, bob, walkBackRef.current.z);
        root.rotation.set(0, Math.atan2(dx, dz), 0);

        const swing = Math.sin(clock.getElapsedTime() * 8.5 + phase) * 0.62;
        if (legLRef.current) legLRef.current.rotation.x = swing;
        if (legRRef.current) legRRef.current.rotation.x = -swing;
        if (activity === 'carry') {
          if (armLRef.current) armLRef.current.rotation.x = -0.95;
          if (armRRef.current) armRRef.current.rotation.x = -0.95;
        } else {
          if (armLRef.current) armLRef.current.rotation.x = -swing * 0.85;
          if (armRRef.current) armRRef.current.rotation.x = swing * 0.85;
        }
        if (torsoRef.current) torsoRef.current.rotation.x = 0.08;
        if (headRef.current) headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, 0, 0.15);
        return;
      }
    }

    if (activity === 'stroll') {
      const ang = t * 0.45;
      const x = strollCenterRef.current.x + Math.cos(ang) * walkRadius;
      const z = strollCenterRef.current.z + Math.sin(ang) * (walkRadius * 0.78);
      const dx = -Math.sin(ang) * walkRadius;
      const dz = Math.cos(ang) * (walkRadius * 0.78);
      root.position.set(x, 0, z);
      root.rotation.set(0, Math.atan2(dx, dz), 0);

      const swing = scrollStore.reducedMotion ? 0 : Math.sin(t * 5.2) * 0.55;
      if (legLRef.current) legLRef.current.rotation.x = swing;
      if (legRRef.current) legRRef.current.rotation.x = -swing;
      if (armLRef.current) armLRef.current.rotation.x = -swing * 0.8;
      if (armRRef.current) armRRef.current.rotation.x = swing * 0.8;
      if (torsoRef.current) torsoRef.current.rotation.x = 0;
      if (headRef.current) headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, 0, 0.15);
      return;
    }

    if (activity === 'carry') {
      // Shuttles smoothly back and forth between garden beds and market stall
      const u = 0.5 + 0.5 * Math.sin(t * 0.52);
      const dir = Math.cos(t * 0.52) >= 0 ? 1 : -1;
      const x = THREE.MathUtils.lerp(-1.6, 1.5, u);
      const z = THREE.MathUtils.lerp(1.5, -0.9, u);
      root.position.set(x, 0, z);
      root.rotation.set(0, Math.atan2(3.1 * dir, -2.4 * dir), 0);

      const swing = scrollStore.reducedMotion ? 0 : Math.sin(t * 5.8) * 0.48;
      if (legLRef.current) legLRef.current.rotation.x = swing;
      if (legRRef.current) legRRef.current.rotation.x = -swing;
      if (armLRef.current) armLRef.current.rotation.x = -0.95;
      if (armRRef.current) armRRef.current.rotation.x = -0.95;
      if (torsoRef.current) torsoRef.current.rotation.x = 0;
      if (headRef.current) headRef.current.rotation.y = THREE.MathUtils.lerp(headRef.current.rotation.y, 0, 0.15);
      return;
    }

    root.position.set(position[0], position[1], position[2]);
    root.rotation.set(0, rotationY, 0);
    if (legLRef.current) legLRef.current.rotation.x = 0;
    if (legRRef.current) legRRef.current.rotation.x = 0;

    if (activity === 'chop') {
      const chop = scrollStore.reducedMotion ? -0.4 : Math.sin(t * 4.2);
      const swing = chop > 0 ? -2.2 * chop : -0.35 + chop * 0.35;
      if (armRRef.current) armRRef.current.rotation.x = swing;
      if (armLRef.current) armLRef.current.rotation.x = swing * 0.7;
      if (torsoRef.current) torsoRef.current.rotation.x = Math.max(0, -chop) * 0.25;
    } else if (activity === 'water') {
      const lean = scrollStore.reducedMotion ? 0.25 : 0.28 + Math.sin(t * 2.1) * 0.16;
      if (torsoRef.current) torsoRef.current.rotation.x = lean;
      if (armRRef.current) armRRef.current.rotation.x = -0.75 - Math.sin(t * 2.1) * 0.28;
      if (armLRef.current) armLRef.current.rotation.x = -0.25;
    } else if (activity === 'chat') {
      if (torsoRef.current) torsoRef.current.rotation.x = 0;
      if (headRef.current) headRef.current.rotation.y = Math.sin(t * 1.9) * 0.24;
      if (armRRef.current) armRRef.current.rotation.x = -0.55 + Math.sin(t * 3.6) * 0.35;
      if (armLRef.current) armLRef.current.rotation.x = -0.25 + Math.cos(t * 2.8) * 0.22;
    } else if (activity === 'wave') {
      if (torsoRef.current) torsoRef.current.rotation.x = 0;
      if (armLRef.current) armLRef.current.rotation.x = 0;
      if (armRRef.current) {
        armRRef.current.rotation.x = -2.45;
        armRRef.current.rotation.z = -0.35 + Math.sin(t * 6.5) * 0.28;
      }
      if (headRef.current) headRef.current.rotation.y = Math.sin(t * 1.5) * 0.3;
    }
  });

  return (
    <group ref={rootRef} position={position} rotation={[0, rotationY, 0]} {...bind}>
      {/* Generous invisible hitbox for effortless mouse grabbing */}
      <mesh position={[0, 0.72, 0]} material={VILLAGER_HITBOX_MAT}>
        <sphereGeometry args={[0.64, 7, 7]} />
      </mesh>
      {/* Legs */}
      <group ref={legLRef} position={[-0.09, 0.44, 0]}>
        <mesh position={[0, -0.22, 0]} material={pantsMat}>
          <boxGeometry args={[0.11, 0.44, 0.12]} />
        </mesh>
      </group>
      <group ref={legRRef} position={[0.09, 0.44, 0]}>
        <mesh position={[0, -0.22, 0]} material={pantsMat}>
          <boxGeometry args={[0.11, 0.44, 0.12]} />
        </mesh>
      </group>

      {/* Upper body pivot */}
      <group ref={torsoRef} position={[0, 0.46, 0]}>
        {/* Tunic */}
        <mesh position={[0, 0.26, 0]} material={tunicMat}>
          <boxGeometry args={[0.32, 0.48, 0.2]} />
        </mesh>
        {/* Head + conical straw/felt hat */}
        <group ref={headRef} position={[0, 0.62, 0]}>
          <mesh material={skinMat}>
            <dodecahedronGeometry args={[0.14, 0]} />
          </mesh>
          <mesh position={[0, 0.13, 0]} material={hatMat}>
            <coneGeometry args={[0.24, 0.16, 6]} />
          </mesh>
        </group>

        {/* Left Arm */}
        <group ref={armLRef} position={[-0.21, 0.44, 0]}>
          <mesh position={[0, -0.18, 0]} material={tunicMat}>
            <boxGeometry args={[0.095, 0.38, 0.1]} />
          </mesh>
        </group>

        {/* Right Arm + Activity Prop */}
        <group ref={armRRef} position={[0.21, 0.44, 0]}>
          <mesh position={[0, -0.18, 0]} material={tunicMat}>
            <boxGeometry args={[0.095, 0.38, 0.1]} />
          </mesh>
          {activity === 'chop' && (
            <group position={[0, -0.34, 0.18]} rotation={[Math.PI / 2, 0, 0]}>
              <mesh material={toolMat}>
                <cylinderGeometry args={[0.022, 0.022, 0.52, 5]} />
              </mesh>
              <mesh position={[0, 0.22, 0.06]} material={steelMat}>
                <boxGeometry args={[0.04, 0.14, 0.18]} />
              </mesh>
            </group>
          )}
          {activity === 'water' && (
            <group position={[0, -0.36, 0.16]}>
              <mesh material={canMat}>
                <cylinderGeometry args={[0.09, 0.11, 0.18, 6]} />
              </mesh>
              <mesh position={[0, 0.02, 0.16]} rotation={[0.9, 0, 0]} material={canMat}>
                <cylinderGeometry args={[0.018, 0.028, 0.22, 5]} />
              </mesh>
            </group>
          )}
        </group>

        {/* Harvest crate held in front when carrying */}
        {activity === 'carry' && (
          <mesh position={[0, 0.14, 0.32]} material={toolMat}>
            <boxGeometry args={[0.36, 0.24, 0.28]} />
          </mesh>
        )}
      </group>
    </group>
  );
}

export function ForestVillage() {
  const rootRef = useRef(null);
  const pathMat = useMemo(() => getFlatMaterial('#b79a70', { roughness: 0.95 }), []);
  const stoneStepMat = useMemo(() => getFlatMaterial('#9a968c', { roughness: 0.92 }), []);

  useFrame(() => {
    const root = rootRef.current;
    if (!root) return;
    const p = scrollStore.current;
    const g = growth(p, 0.76, 0.89, false);
    if (g <= 0.01) {
      root.visible = false;
      return;
    }
    root.visible = true;
    root.scale.setScalar(g);
  });

  return (
    <group ref={rootRef} position={VILLAGE_CENTER} visible={false}>
      {/* Packed-earth village glade square */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.015, 0]} material={pathMat}>
        <circleGeometry args={[4.6, 12]} />
      </mesh>
      {/* Stepping stones */}
      {[
        [-0.8, 1.5],
        [0.4, 2.2],
        [1.4, 1.1],
        [-1.8, 0.5],
        [0.9, -1.0],
      ].map(([sx, sz], i) => (
        <mesh key={i} rotation={[-Math.PI / 2, 0, i * 0.7]} position={[sx, 0.025, sz]} material={stoneStepMat}>
          <circleGeometry args={[0.26, 6]} />
        </mesh>
      ))}

      {/* 4 Cozy Low-Poly Cottages framing the village glade */}
      <LowPolyCottage position={[-3.3, 0, -2.5]} rotationY={0.65} roofColor="#b95035" smokePhase={0.0} />
      <LowPolyCottage position={[0.4, 0, -3.9]} rotationY={-0.12} scale={1.08} roofColor="#46627a" smokePhase={0.33} />
      <LowPolyCottage position={[3.8, 0, -0.3]} rotationY={-1.45} scale={0.95} roofColor="#4c7448" smokePhase={0.66} />
      <LowPolyCottage position={[-3.9, 0, 0.7]} rotationY={1.32} scale={0.9} roofColor="#b87e32" hasSmoke={false} />

      {/* Central Campfire, Well, Market Stall, Garden Beds, Woodpile, Lanterns */}
      <VillageCampfire position={[0.1, 0, 0.4]} />
      <VillageProps />

      {/* 7 Animated Low-Poly Villagers Doing Random Activities */}
      <LowPolyVillager activity="chop" position={[2.25, 0, 1.9]} rotationY={Math.PI / 2} tunicColor="#c94a38" hatColor="#7c5633" phase={0.2} />
      <LowPolyVillager activity="water" position={[-1.3, 0, 2.25]} rotationY={-Math.PI / 2} tunicColor="#2a9d8f" hatColor="#d9b26f" phase={1.1} />
      <LowPolyVillager activity="stroll" position={[0.0, 0, 0.2]} tunicColor="#e9a03b" hatColor="#5e432b" phase={0.5} walkRadius={2.35} />
      <LowPolyVillager activity="carry" position={[0, 0, 0]} tunicColor="#4f6d9a" hatColor="#c8a464" phase={2.4} />
      <LowPolyVillager activity="chat" position={[-0.95, 0, 1.05]} rotationY={2.1} tunicColor="#7b5ea7" hatColor="#3b322c" phase={0.7} />
      <LowPolyVillager activity="chat" position={[0.92, 0, -0.25]} rotationY={-0.9} tunicColor="#4c956c" hatColor="#a47548" phase={2.1} />
      <LowPolyVillager activity="wave" position={[1.9, 0, -1.0]} rotationY={0.45} tunicColor="#d96b43" hatColor="#e0c080" phase={1.6} />
    </group>
  );
}

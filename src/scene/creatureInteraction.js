import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import { scrollStore } from '../scroll/useScrollProgress.js';

let nextCreatureId = 1;

export const dragState = {
  activeId: null,
  activeWorldPos: new THREE.Vector3(),
  activeRadius: 0.6,
  hoveredCount: 0,
  dustListeners: new Set(),
};

/**
 * Subscribe a renderer (DustSprites) to dust burst events.
 */
export function subscribeDustSprites(fn) {
  dragState.dustListeners.add(fn);
  return () => dragState.dustListeners.delete(fn);
}

/**
 * Emit a burst of dust sprites at a world-space position.
 */
export function emitDustSprites(worldPos, options = {}) {
  const x = Array.isArray(worldPos) ? worldPos[0] : worldPos.x;
  const y = Array.isArray(worldPos) ? worldPos[1] : worldPos.y;
  const z = Array.isArray(worldPos) ? worldPos[2] : worldPos.z;
  const payload = {
    x,
    y,
    z,
    count: options.count ?? 14,
    scale: options.scale ?? 1,
    airborne: Boolean(options.airborne),
  };
  for (const fn of dragState.dustListeners) {
    fn(payload);
  }
}

function updateCursor() {
  if (typeof document === 'undefined') return;
  if (dragState.activeId !== null) {
    document.body.style.cursor = 'grabbing';
  } else if (dragState.hoveredCount > 0) {
    document.body.style.cursor = 'grab';
  } else {
    document.body.style.cursor = '';
  }
}

const _camDir = new THREE.Vector3();
const _hit = new THREE.Vector3();
const _prevWorld = new THREE.Vector3();
const _localPos = new THREE.Vector3();
const _worldTmp = new THREE.Vector3();

/**
 * Hook that turns any 3D creature into a "hand of god" draggable entity.
 *
 * Returns:
 * - stateRef: mutable imperative state ({ mode, grabTime, recoverProgress, swingX, swingZ, squashY, squashXZ, vel, worldPos })
 * - bind: pointer event handlers to spread on the creature's root <group>
 * - stepDrag(dt): call inside useFrame when mode !== 'normal'; returns current state snapshot
 */
export function useCreatureDrag({
  rootRef,
  liftHeight = 1.3,
  minHeight = 0.55,
  maxHeight = 13.5,
  maxRadius = 24,
  auraRadius = 0.65,
  isAirborne = false,
  dustScale = 1,
  onDropLanded = null,
}) {
  const { camera, gl } = useThree();
  const idRef = useRef(null);
  if (idRef.current === null) {
    idRef.current = nextCreatureId++;
  }

  const onDropLandedRef = useRef(onDropLanded);
  onDropLandedRef.current = onDropLanded;

  const isHoveredRef = useRef(false);
  const cleanupDragRef = useRef(null);

  const stateRef = useRef({
    mode: 'normal', // 'normal' | 'grabbed' | 'falling' | 'recovering'
    grabTime: 0,
    recoverTime: 0,
    recoverDuration: 0.6,
    recoverProgress: 0,
    worldPos: new THREE.Vector3(),
    targetWorldPos: new THREE.Vector3(),
    grabOffset: new THREE.Vector3(),
    vel: new THREE.Vector3(),
    plane: new THREE.Plane(),
    raycaster: new THREE.Raycaster(),
    pointerNdc: new THREE.Vector2(),
    swingX: 0,
    swingZ: 0,
    squashY: 1,
    squashXZ: 1,
    squashVelY: 0,
  });

  useEffect(() => {
    return () => {
      if (isHoveredRef.current) {
        isHoveredRef.current = false;
        dragState.hoveredCount = Math.max(0, dragState.hoveredCount - 1);
      }
      if (cleanupDragRef.current) {
        cleanupDragRef.current(false);
        cleanupDragRef.current = null;
      }
      updateCursor();
    };
  }, []);

  const bind = useMemo(() => {
    const computeNdc = (clientX, clientY, outNdc) => {
      const rect = gl.domElement.getBoundingClientRect();
      outNdc.x = ((clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      outNdc.y = -((clientY - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerOver = (e) => {
      e.stopPropagation();
      if (!isHoveredRef.current) {
        isHoveredRef.current = true;
        dragState.hoveredCount += 1;
        updateCursor();
      }
    };

    const onPointerOut = () => {
      if (isHoveredRef.current) {
        isHoveredRef.current = false;
        dragState.hoveredCount = Math.max(0, dragState.hoveredCount - 1);
        updateCursor();
      }
    };

    const onPointerDown = (e) => {
      // Only primary mouse button or touch/pen
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (dragState.activeId !== null) return;

      const root = rootRef.current;
      if (!root || !root.visible) return;

      e.stopPropagation();

      const st = stateRef.current;
      dragState.activeId = idRef.current;
      dragState.activeRadius = auraRadius;

      // Freeze page scroll while holding a creature
      scrollStore.lenis?.stop();
      gl.domElement.style.touchAction = 'none';
      if (typeof document !== 'undefined') {
        document.body.style.userSelect = 'none';
      }
      updateCursor();

      root.getWorldPosition(st.worldPos);
      const liftY = Math.min(maxHeight, Math.max(minHeight, st.worldPos.y + liftHeight));

      camera.getWorldDirection(_camDir);
      const anchor = _worldTmp.set(st.worldPos.x, liftY, st.worldPos.z);
      st.plane.setFromNormalAndCoplanarPoint(_camDir, anchor);

      computeNdc(e.clientX, e.clientY, st.pointerNdc);
      st.raycaster.setFromCamera(st.pointerNdc, camera);
      if (st.raycaster.ray.intersectPlane(st.plane, _hit)) {
        st.grabOffset.set(
          st.worldPos.x - _hit.x,
          liftY - _hit.y,
          st.worldPos.z - _hit.z
        );
      } else {
        st.grabOffset.set(0, 0, 0);
      }

      st.targetWorldPos.set(st.worldPos.x, liftY, st.worldPos.z);
      dragState.activeWorldPos.copy(st.worldPos);

      st.mode = 'grabbed';
      st.grabTime = 0;
      st.vel.set(0, 0, 0);
      st.squashY = 1.26;
      st.squashXZ = 0.82;
      st.squashVelY = 0;

      // Little puff of dust/sparkles on pickup
      emitDustSprites(st.worldPos, {
        count: 6,
        scale: dustScale * 0.55,
        airborne: true,
      });

      const handleMove = (ev) => {
        if (dragState.activeId !== idRef.current) return;
        computeNdc(ev.clientX, ev.clientY, st.pointerNdc);
        st.raycaster.setFromCamera(st.pointerNdc, camera);
        if (st.raycaster.ray.intersectPlane(st.plane, _hit)) {
          let tx = _hit.x + st.grabOffset.x;
          let ty = _hit.y + st.grabOffset.y;
          let tz = _hit.z + st.grabOffset.z;

          ty = THREE.MathUtils.clamp(ty, minHeight, maxHeight);
          const r = Math.hypot(tx, tz);
          if (r > maxRadius) {
            const k = maxRadius / r;
            tx *= k;
            tz *= k;
          }
          st.targetWorldPos.set(tx, ty, tz);
        }
      };

      const finishDrag = (shouldRelease = true) => {
        window.removeEventListener('pointermove', handleMove);
        window.removeEventListener('pointerup', handleUp);
        window.removeEventListener('pointercancel', handleUp);
        window.removeEventListener('blur', handleUp);
        cleanupDragRef.current = null;

        if (dragState.activeId === idRef.current) {
          dragState.activeId = null;
        }
        scrollStore.lenis?.start();
        gl.domElement.style.touchAction = '';
        if (typeof document !== 'undefined') {
          document.body.style.userSelect = '';
        }
        updateCursor();

        if (!shouldRelease) return;

        if (isAirborne) {
          emitDustSprites(st.worldPos, {
            count: 14,
            scale: dustScale,
            airborne: true,
          });
          st.mode = 'recovering';
          st.recoverDuration = 0.65;
          st.recoverTime = 0.65;
          st.squashY = 0.85;
          st.squashXZ = 1.15;
          onDropLandedRef.current?.(st.worldPos.clone(), st.vel.clone());
        } else {
          // Gentle clamped throw momentum on drop
          st.vel.x = THREE.MathUtils.clamp(st.vel.x * 0.42, -6.5, 6.5);
          st.vel.y = THREE.MathUtils.clamp(st.vel.y * 0.3, -3.5, 4.0);
          st.vel.z = THREE.MathUtils.clamp(st.vel.z * 0.42, -6.5, 6.5);
          st.mode = 'falling';
        }
      };

      const handleUp = () => finishDrag(true);

      cleanupDragRef.current = finishDrag;
      window.addEventListener('pointermove', handleMove, { passive: true });
      window.addEventListener('pointerup', handleUp);
      window.addEventListener('pointercancel', handleUp);
      window.addEventListener('blur', handleUp);
    };

    return { onPointerOver, onPointerOut, onPointerDown };
  }, [
    camera,
    gl,
    rootRef,
    liftHeight,
    minHeight,
    maxHeight,
    maxRadius,
    auraRadius,
    isAirborne,
    dustScale,
  ]);

  const applyWorldPositionToRoot = (root, worldPos) => {
    if (root.parent) {
      _localPos.copy(worldPos);
      root.parent.worldToLocal(_localPos);
      root.position.copy(_localPos);
    } else {
      root.position.copy(worldPos);
    }
  };

  const stepDrag = (rawDelta) => {
    const dt = Math.min(rawDelta || 0.016, 0.05);
    const st = stateRef.current;
    const root = rootRef.current;

    if (st.mode === 'normal' || !root) {
      return st;
    }

    // Spring squash-and-stretch back to 1.0
    const springK = 140;
    const springDamp = 14;
    const forceY = (1 - st.squashY) * springK - st.squashVelY * springDamp;
    st.squashVelY += forceY * dt;
    st.squashY = THREE.MathUtils.clamp(st.squashY + st.squashVelY * dt, 0.55, 1.45);
    st.squashXZ = THREE.MathUtils.clamp(1 / Math.sqrt(Math.max(0.4, st.squashY)), 0.72, 1.38);

    if (st.mode === 'grabbed') {
      st.grabTime += dt;
      _prevWorld.copy(st.worldPos);

      const followAlpha = 1 - Math.exp(-16 * dt);
      st.worldPos.lerp(st.targetWorldPos, followAlpha);

      const invDt = 1 / Math.max(dt, 0.008);
      const instVx = (st.worldPos.x - _prevWorld.x) * invDt;
      const instVy = (st.worldPos.y - _prevWorld.y) * invDt;
      const instVz = (st.worldPos.z - _prevWorld.z) * invDt;
      const velAlpha = 1 - Math.exp(-10 * dt);
      st.vel.x = THREE.MathUtils.lerp(st.vel.x, instVx, velAlpha);
      st.vel.y = THREE.MathUtils.lerp(st.vel.y, instVy, velAlpha);
      st.vel.z = THREE.MathUtils.lerp(st.vel.z, instVz, velAlpha);

      // Pendulum dangle angles driven by drag inertia + helpless mid-air sway
      const targetSwingZ =
        THREE.MathUtils.clamp(-st.vel.x * 0.075, -0.58, 0.58) +
        Math.sin(st.grabTime * 9.5) * 0.14;
      const targetSwingX =
        THREE.MathUtils.clamp(st.vel.z * 0.075, -0.52, 0.52) +
        Math.cos(st.grabTime * 7.8) * 0.1;

      const swingAlpha = 1 - Math.exp(-10 * dt);
      st.swingZ = THREE.MathUtils.lerp(st.swingZ, targetSwingZ, swingAlpha);
      st.swingX = THREE.MathUtils.lerp(st.swingX, targetSwingX, swingAlpha);

      dragState.activeWorldPos.copy(st.worldPos);
      applyWorldPositionToRoot(root, st.worldPos);
      return st;
    }

    if (st.mode === 'falling') {
      st.grabTime += dt;
      st.vel.y -= 18.5 * dt;
      st.worldPos.x += st.vel.x * dt;
      st.worldPos.y += st.vel.y * dt;
      st.worldPos.z += st.vel.z * dt;

      const r = Math.hypot(st.worldPos.x, st.worldPos.z);
      if (r > maxRadius) {
        const k = maxRadius / r;
        st.worldPos.x *= k;
        st.worldPos.z *= k;
      }

      st.swingX = THREE.MathUtils.lerp(st.swingX, 0.22, 1 - Math.exp(-5 * dt));
      st.swingZ = THREE.MathUtils.lerp(st.swingZ, 0, 1 - Math.exp(-5 * dt));

      if (st.worldPos.y <= 0) {
        st.worldPos.y = 0;
        applyWorldPositionToRoot(root, st.worldPos);

        // POOF! Dust sprites on ground impact
        emitDustSprites(st.worldPos, {
          count: 16,
          scale: dustScale,
          airborne: false,
        });

        st.mode = 'recovering';
        st.recoverDuration = 0.58;
        st.recoverTime = 0.58;
        st.recoverProgress = 0;
        st.squashY = 0.66;
        st.squashXZ = 1.24;
        st.squashVelY = 0;
        st.vel.set(0, 0, 0);

        onDropLandedRef.current?.(st.worldPos.clone(), st.vel.clone());
        return st;
      }

      applyWorldPositionToRoot(root, st.worldPos);
      return st;
    }

    if (st.mode === 'recovering') {
      st.recoverTime -= dt;
      st.recoverProgress = THREE.MathUtils.clamp(
        1 - st.recoverTime / Math.max(0.01, st.recoverDuration),
        0,
        1
      );
      st.swingX = THREE.MathUtils.lerp(st.swingX, 0, 1 - Math.exp(-12 * dt));
      st.swingZ = THREE.MathUtils.lerp(st.swingZ, 0, 1 - Math.exp(-12 * dt));

      if (st.recoverTime <= 0) {
        st.mode = 'normal';
        st.recoverTime = 0;
        st.recoverProgress = 1;
        st.swingX = 0;
        st.swingZ = 0;
        st.squashY = 1;
        st.squashXZ = 1;
        st.squashVelY = 0;
      }
      return st;
    }

    return st;
  };

  return { stateRef, bind, stepDrag };
}

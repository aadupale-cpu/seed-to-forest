import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame } from '@react-three/fiber';
import { useTexture } from '@react-three/drei';
import { textureUrl } from './assets.js';
import { dragState, subscribeDustSprites } from './creatureInteraction.js';

const MAX_DUST_SPRITES = 72;
const MAX_SPARKLE_SPRITES = 36;
const NO_RAYCAST = () => null;

/**
 * Generates a soft, billowy low-poly/painterly dust puff sprite texture.
 */
function createDustPuffTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 128, 128);
    // Layered soft puffs for a fluffy cloud-sprite silhouette
    const puffs = [
      [64, 64, 44, 0.92],
      [46, 56, 30, 0.78],
      [82, 58, 28, 0.78],
      [58, 44, 26, 0.72],
      [70, 78, 28, 0.72],
      [48, 74, 24, 0.65],
    ];
    for (const [cx, cy, r, alpha] of puffs) {
      const grad = ctx.createRadialGradient(cx, cy, r * 0.12, cx, cy, r);
      grad.addColorStop(0, `rgba(255, 250, 238, ${alpha})`);
      grad.addColorStop(0.55, `rgba(242, 230, 206, ${alpha * 0.68})`);
      grad.addColorStop(1, 'rgba(230, 214, 186, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a vertical golden "Hand of God" tractor-beam texture.
 */
function createDivineBeamTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const vGrad = ctx.createLinearGradient(0, 0, 0, 256);
    vGrad.addColorStop(0, 'rgba(255, 245, 198, 0)');
    vGrad.addColorStop(0.45, 'rgba(255, 238, 172, 0.28)');
    vGrad.addColorStop(0.85, 'rgba(255, 244, 204, 0.48)');
    vGrad.addColorStop(1, 'rgba(255, 244, 204, 0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, 128, 256);

    ctx.globalCompositeOperation = 'destination-in';
    const hGrad = ctx.createLinearGradient(0, 0, 128, 0);
    hGrad.addColorStop(0, 'rgba(0,0,0,0)');
    hGrad.addColorStop(0.32, 'rgba(0,0,0,1)');
    hGrad.addColorStop(0.68, 'rgba(0,0,0,1)');
    hGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, 128, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

const DUST_PALETTE = [
  new THREE.Color('#f7efe0'),
  new THREE.Color('#ebd9bd'),
  new THREE.Color('#dcc6a3'),
  new THREE.Color('#fff5dc'),
];

/**
 * Pooled Dust Sprites + Golden Divine Grab Aura ("Hand of God" feedback).
 * Mounted once inside SceneRoot so every draggable creature shares zero-GC effects.
 */
export function DustSprites() {
  const glowTex = useTexture(textureUrl('glow_particle.png'));
  const dustTex = useMemo(() => createDustPuffTexture(), []);
  const beamTex = useMemo(() => createDivineBeamTexture(), []);

  const dustSpriteRefs = useRef([]);
  const dustMatRefs = useRef([]);
  const sparkleSpriteRefs = useRef([]);
  const sparkleMatRefs = useRef([]);

  const auraGroupRef = useRef(null);
  const haloRef = useRef(null);
  const haloMatRef = useRef(null);
  const beamMat1Ref = useRef(null);
  const beamMat2Ref = useRef(null);
  const glowSpriteRef = useRef(null);
  const glowMatRef = useRef(null);
  const auraOpacityRef = useRef(0);

  const dustPool = useMemo(
    () =>
      Array.from({ length: MAX_DUST_SPRITES }, () => ({
        active: false,
        age: 0,
        life: 0.85,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        startScale: 0.16,
        endScale: 0.65,
        drag: 3.4,
        rise: 0.45,
        baseOpacity: 0.85,
        color: DUST_PALETTE[0],
      })),
    []
  );

  const sparklePool = useMemo(
    () =>
      Array.from({ length: MAX_SPARKLE_SPRITES }, () => ({
        active: false,
        age: 0,
        life: 0.7,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        scale: 0.2,
      })),
    []
  );

  const dustCursorRef = useRef(0);
  const sparkleCursorRef = useRef(0);

  useEffect(() => {
    return () => {
      dustTex.dispose();
      beamTex.dispose();
    };
  }, [dustTex, beamTex]);

  useEffect(() => {
    return subscribeDustSprites(({ x, y, z, count, scale, airborne }) => {
      const puffCount = Math.min(count, 20);
      for (let i = 0; i < puffCount; i++) {
        const idx = dustCursorRef.current % MAX_DUST_SPRITES;
        dustCursorRef.current += 1;
        const p = dustPool[idx];

        const angle = (i / puffCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.5;
        const speed = (airborne ? 0.55 : 0.95) * (0.65 + Math.random() * 0.9) * scale;
        const startOffset = (airborne ? 0.04 : 0.1) * scale;

        p.active = true;
        p.age = 0;
        p.life = (airborne ? 0.55 : 0.72) + Math.random() * 0.4;
        p.pos.set(
          x + Math.cos(angle) * startOffset,
          Math.max(0.08, y + (airborne ? (Math.random() - 0.5) * 0.15 : 0.1 * scale)),
          z + Math.sin(angle) * startOffset
        );
        p.vel.set(
          Math.cos(angle) * speed,
          (airborne ? 0.25 + Math.random() * 0.5 : 0.65 + Math.random() * 0.9) * scale,
          Math.sin(angle) * speed
        );
        p.startScale = (0.14 + Math.random() * 0.1) * scale;
        p.endScale = (0.48 + Math.random() * 0.42) * scale;
        p.drag = airborne ? 3.0 : 3.6;
        p.rise = (airborne ? 0.2 : 0.35) * scale;
        p.baseOpacity = airborne ? 0.72 : 0.88;
        p.color = DUST_PALETTE[Math.floor(Math.random() * DUST_PALETTE.length)];

        const mat = dustMatRefs.current[idx];
        if (mat) mat.color.copy(p.color);
      }

      // Companion golden dust motes/sparkles
      const sparkCount = Math.max(4, Math.round(puffCount * 0.5));
      for (let i = 0; i < sparkCount; i++) {
        const idx = sparkleCursorRef.current % MAX_SPARKLE_SPRITES;
        sparkleCursorRef.current += 1;
        const sp = sparklePool[idx];

        const angle = Math.random() * Math.PI * 2;
        const speed = (0.7 + Math.random() * 1.1) * scale;

        sp.active = true;
        sp.age = 0;
        sp.life = 0.5 + Math.random() * 0.38;
        sp.pos.set(
          x + (Math.random() - 0.5) * 0.18 * scale,
          Math.max(0.08, y + 0.12 * scale),
          z + (Math.random() - 0.5) * 0.18 * scale
        );
        sp.vel.set(
          Math.cos(angle) * speed,
          (0.85 + Math.random() * 1.15) * scale,
          Math.sin(angle) * speed
        );
        sp.scale = (0.14 + Math.random() * 0.14) * scale;
      }
    });
  }, [dustPool, sparklePool]);

  useFrame(({ clock }, rawDelta) => {
    const dt = Math.min(rawDelta, 0.05);
    const t = clock.getElapsedTime();

    // Update dust puff sprites
    for (let i = 0; i < MAX_DUST_SPRITES; i++) {
      const p = dustPool[i];
      const sprite = dustSpriteRefs.current[i];
      const mat = dustMatRefs.current[i];
      if (!sprite || !mat) continue;

      if (!p.active) {
        if (sprite.visible) sprite.visible = false;
        continue;
      }

      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        sprite.visible = false;
        continue;
      }

      const u = p.age / p.life;
      const damp = Math.exp(-p.drag * dt);
      p.vel.x *= damp;
      p.vel.z *= damp;
      p.vel.y = p.vel.y * Math.exp(-2.6 * dt) + p.rise * dt;

      p.pos.addScaledVector(p.vel, dt);
      sprite.visible = true;
      sprite.position.copy(p.pos);

      // Bloom rapidly on impact, then swell softly and fade away
      const easeOut = 1 - Math.pow(1 - u, 3);
      const s = THREE.MathUtils.lerp(p.startScale, p.endScale, easeOut);
      sprite.scale.set(s, s, 1);

      const fadeIn = Math.min(1, u * 7);
      const fadeOut = Math.pow(1 - u, 1.55);
      mat.opacity = p.baseOpacity * fadeIn * fadeOut;
    }

    // Update golden sparkle motes
    for (let i = 0; i < MAX_SPARKLE_SPRITES; i++) {
      const sp = sparklePool[i];
      const sprite = sparkleSpriteRefs.current[i];
      const mat = sparkleMatRefs.current[i];
      if (!sprite || !mat) continue;

      if (!sp.active) {
        if (sprite.visible) sprite.visible = false;
        continue;
      }

      sp.age += dt;
      if (sp.age >= sp.life) {
        sp.active = false;
        sprite.visible = false;
        continue;
      }

      const u = sp.age / sp.life;
      sp.vel.multiplyScalar(Math.exp(-2.4 * dt));
      sp.vel.y += 0.45 * dt;
      sp.pos.addScaledVector(sp.vel, dt);

      sprite.visible = true;
      sprite.position.copy(sp.pos);
      const twinkle = 0.75 + 0.25 * Math.sin(t * 22 + i * 2.1);
      const s = sp.scale * (1 - u * 0.45) * twinkle;
      sprite.scale.set(s, s, 1);
      mat.opacity = 0.9 * Math.sin(u * Math.PI);
    }

    // Update golden "Hand of God" grab aura around currently held creature
    const auraGroup = auraGroupRef.current;
    if (auraGroup) {
      const isGrabbing = dragState.activeId !== null;
      const targetOp = isGrabbing ? 1 : 0;
      auraOpacityRef.current = THREE.MathUtils.lerp(
        auraOpacityRef.current,
        targetOp,
        1 - Math.exp(-(isGrabbing ? 14 : 10) * dt)
      );
      const op = auraOpacityRef.current;

      if (op <= 0.01) {
        auraGroup.visible = false;
      } else {
        auraGroup.visible = true;
        auraGroup.position.copy(dragState.activeWorldPos);
        const r = Math.max(0.28, dragState.activeRadius);
        const pulse = 1 + Math.sin(t * 7.5) * 0.07;

        if (haloRef.current) {
          haloRef.current.position.y = r * 1.15;
          haloRef.current.scale.setScalar(r * 0.92 * pulse);
          haloRef.current.rotation.z = t * 1.6;
        }
        if (haloMatRef.current) {
          haloMatRef.current.opacity = 0.78 * op;
        }
        if (beamMat1Ref.current) {
          beamMat1Ref.current.opacity = 0.36 * op;
        }
        if (beamMat2Ref.current) {
          beamMat2Ref.current.opacity = 0.3 * op;
        }
        if (glowSpriteRef.current) {
          glowSpriteRef.current.position.y = r * 0.45;
          const gs = r * 2.2 * pulse;
          glowSpriteRef.current.scale.set(gs, gs, 1);
        }
        if (glowMatRef.current) {
          glowMatRef.current.opacity = 0.48 * op;
        }
      }
    }
  });

  return (
    <group>
      {/* Pooled dust puff sprites */}
      {dustPool.map((_, i) => (
        <sprite
          key={`dust-${i}`}
          ref={(el) => {
            dustSpriteRefs.current[i] = el;
          }}
          visible={false}
          frustumCulled={false}
          raycast={NO_RAYCAST}
        >
          <spriteMaterial
            ref={(el) => {
              dustMatRefs.current[i] = el;
            }}
            map={dustTex}
            color="#f3e8d4"
            transparent
            opacity={0}
            depthWrite={false}
          />
        </sprite>
      ))}

      {/* Pooled golden sparkle dust motes */}
      {sparklePool.map((_, i) => (
        <sprite
          key={`sparkle-${i}`}
          ref={(el) => {
            sparkleSpriteRefs.current[i] = el;
          }}
          visible={false}
          frustumCulled={false}
          raycast={NO_RAYCAST}
        >
          <spriteMaterial
            ref={(el) => {
              sparkleMatRefs.current[i] = el;
            }}
            map={glowTex}
            color="#ffe599"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      ))}

      {/* Divine "Hand of God" golden beam + halo tracking grabbed creature */}
      <group ref={auraGroupRef} visible={false}>
        {/* Floating golden halo ring above the held creature */}
        <mesh ref={haloRef} rotation={[Math.PI / 2, 0, 0]} raycast={NO_RAYCAST}>
          <torusGeometry args={[0.42, 0.042, 6, 14]} />
          <meshBasicMaterial
            ref={haloMatRef}
            color="#ffe680"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Crossed vertical sunbeams descending from above */}
        <mesh position={[0, 3.6, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[1.4, 7.2]} />
          <meshBasicMaterial
            ref={beamMat1Ref}
            map={beamTex}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>
        <mesh position={[0, 3.6, 0]} rotation={[0, Math.PI / 2, 0]} raycast={NO_RAYCAST}>
          <planeGeometry args={[1.4, 7.2]} />
          <meshBasicMaterial
            ref={beamMat2Ref}
            map={beamTex}
            transparent
            opacity={0}
            depthWrite={false}
            side={THREE.DoubleSide}
            blending={THREE.AdditiveBlending}
          />
        </mesh>

        {/* Warm divine glow sprite cradling the creature */}
        <sprite ref={glowSpriteRef} raycast={NO_RAYCAST}>
          <spriteMaterial
            ref={glowMatRef}
            map={glowTex}
            color="#ffdf80"
            transparent
            opacity={0}
            depthWrite={false}
            blending={THREE.AdditiveBlending}
          />
        </sprite>
      </group>
    </group>
  );
}

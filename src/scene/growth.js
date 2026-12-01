export function clamp(x, min = 0, max = 1) {
  return Math.min(max, Math.max(min, x));
}

export function smootherstep(edge0, edge1, x) {
  if (edge1 === edge0) return x < edge0 ? 0 : 1;
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * t * (t * (t * 6 - 15) + 10);
}

export function easeOutBack(t, overshoot = 1.70158) {
  const x = clamp(t, 0, 1);
  const c3 = overshoot + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + overshoot * Math.pow(x - 1, 2);
}

export function growth(progress, start, end, useOvershoot = false) {
  if (progress <= start) return 0;
  if (progress >= end) return 1;
  const linear = clamp((progress - start) / Math.max(1e-6, end - start), 0, 1);
  if (useOvershoot) {
    return easeOutBack(linear);
  }
  return smootherstep(0, 1, linear);
}

export function stageOpacity(progress, from, to, isFirst = false, isLast = false) {
  const fadeInSpan = isFirst ? 0.03 : 0.035;
  const fadeOutSpan = 0.035;

  const fadeIn = isFirst
    ? 1
    : smootherstep(from - 0.01, from + fadeInSpan, progress);
  const fadeOut = isLast
    ? 1
    : 1 - smootherstep(to - fadeOutSpan, to + 0.008, progress);

  return clamp(fadeIn * fadeOut, 0, 1);
}

/**
 * Maps normalized scroll progress (0..1) into uniform Catmull-Rom curve parameter u (0..1)
 * using keyframe `p` values so the curve passes through each keyframe at its exact `p`.
 */
export function mapProgressToCurveU(keyframes, progress) {
  const n = keyframes.length;
  if (n <= 1) return 0;
  const p = clamp(progress, 0, 1);

  if (p <= keyframes[0].p) return 0;
  if (p >= keyframes[n - 1].p) return 1;

  for (let i = 0; i < n - 1; i++) {
    const a = keyframes[i].p;
    const b = keyframes[i + 1].p;
    if (p >= a && p <= b) {
      const localT = (p - a) / Math.max(1e-6, b - a);
      return (i + localT) / (n - 1);
    }
  }
  return 1;
}

/**
 * Finds bracketing keyframes and interpolation factor t for piecewise-linear channels (lights/fog).
 */
export function findKeyframeBracket(keyframes, progress) {
  const n = keyframes.length;
  const p = clamp(progress, 0, 1);

  if (p <= keyframes[0].p) {
    return { prev: keyframes[0], next: keyframes[0], t: 0 };
  }
  if (p >= keyframes[n - 1].p) {
    return { prev: keyframes[n - 1], next: keyframes[n - 1], t: 0 };
  }

  for (let i = 0; i < n - 1; i++) {
    const prev = keyframes[i];
    const next = keyframes[i + 1];
    if (p >= prev.p && p <= next.p) {
      const t = (p - prev.p) / Math.max(1e-6, next.p - prev.p);
      return { prev, next, t };
    }
  }
  return { prev: keyframes[n - 1], next: keyframes[n - 1], t: 0 };
}

/**
 * Deterministic PRNG for repeatable particle & rock placements.
 */
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function rand() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

#!/usr/bin/env python3
"""Procedural asset generator for "Seed to Forest" (original work, no third-party content).
Run: pip install trimesh numpy pillow ; python tools/generate_assets.py
World units = metres, +Y up, every model pivots at its base (y=0)."""
import numpy as np, trimesh, json, os, math
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
A = os.path.normpath(os.path.join(HERE, '..', 'public', 'assets'))
MD, TD, DD = [os.path.join(A, d) for d in ('models', 'textures', 'data')]
for d in (MD, TD, DD): os.makedirs(d, exist_ok=True)
rng = np.random.default_rng(42)

def rgb(*c): return np.array(c, float)
def lerp(a, b, t): return a + (b - a) * t

def mk(V, F, C):
    V = np.asarray(V, float); F = np.asarray(F, int); C = np.clip(np.asarray(C, float), 0, 255)
    if C.shape[1] == 3: C = np.hstack([C, 255 * np.ones((len(C), 1))])
    m = trimesh.Trimesh(V, F, process=False)
    m.visual = trimesh.visual.ColorVisuals(m, vertex_colors=C.astype(np.uint8))
    return m

def merge(ms): return trimesh.util.concatenate(ms)

def outward(m, ref=(0, 0, 0)):
    n = m.face_normals; cen = m.triangles_center - np.array(ref)
    flip = (n * cen).sum(1) < 0
    f = m.faces.copy(); f[flip] = f[flip][:, ::-1]
    return mk(m.vertices, f, m.visual.vertex_colors)

def tube(path, radii, sides=8, c0=(90, 60, 40), c1=(70, 45, 30)):
    path = np.asarray(path, float); n = len(path)
    radii = np.maximum(np.asarray(radii, float), 1e-4)
    T = np.gradient(path, axis=0); T /= np.linalg.norm(T, axis=1, keepdims=True)
    V, C, F, Np = [], [], [], None
    for i in range(n):
        t = T[i]
        if Np is None:
            ref = np.array([1., 0, 0]) if abs(t[0]) < 0.9 else np.array([0, 0, 1.])
            Nn = np.cross(t, ref)
        else:
            Nn = Np - np.dot(Np, t) * t
        Nn /= np.linalg.norm(Nn); B = np.cross(t, Nn); Np = Nn
        for k in range(sides):
            a = 2 * np.pi * k / sides
            V.append(path[i] + radii[i] * (math.cos(a) * Nn + math.sin(a) * B))
            C.append(lerp(rgb(*c0), rgb(*c1), i / (n - 1)) * (0.9 + 0.2 * (k % 2)))
    for i in range(n - 1):
        for k in range(sides):
            a = i * sides + k; b = i * sides + (k + 1) % sides; c = a + sides; d = b + sides
            F += [[a, b, c], [b, d, c]]
    for idx, start in ((0, True), (n - 1, False)):
        ctr = len(V); V.append(path[idx]); C.append(C[idx * sides])
        for k in range(sides):
            r0 = idx * sides + k; r1 = idx * sides + (k + 1) % sides
            F.append([ctr, r1, r0] if start else [ctr, r0, r1])
    return mk(V, F, C)

def leaf(base, yaw, pitch, length, width, droop, c0, c1, nu=7, nv=3, fold=0.25, wp=0.75):
    pts, cols = [], []; x = y = 0.0; step = length / (nu - 1)
    cy, sy = math.cos(yaw), math.sin(yaw)
    for i in range(nu):
        t = i / (nu - 1)
        if i > 0:
            ang = pitch - droop * t
            x += step * math.cos(ang); y += step * math.sin(ang)
        w = width * max(abs(math.sin(math.pi * t)) ** wp, 0.05)
        for j in range(nv):
            s = -1 + 2 * j / (nv - 1)
            lx, ly, lz = x, y + abs(s) * w * fold, s * w
            pts.append(np.array(base, float) + [lx * cy + lz * sy, ly, -lx * sy + lz * cy])
            cols.append(lerp(rgb(*c0), rgb(*c1), t) * (1 - 0.12 * abs(s)))
    F = []
    for i in range(nu - 1):
        for j in range(nv - 1):
            a = i * nv + j; b = a + 1; c = a + nv; d = c + 1
            F += [[a, c, b], [b, c, d]]
    F = np.array(F); F = np.vstack([F, F[:, ::-1]])  # double-sided
    return mk(pts, F, cols)

def blob(center, r, color, squash=0.8, sub=2, jitter=0.18, tint=14):
    ico = trimesh.creation.icosphere(subdivisions=sub, radius=1.0)
    v = ico.vertices.copy()
    k = 1 + rng.uniform(-jitter, jitter, (len(v), 1))
    v = v * k * np.array([r, r * squash, r]) + np.array(center, float)
    ys = (ico.vertices[:, 1] + 1) / 2
    col = np.array(color, float)[None, :] * (0.68 + 0.55 * ys[:, None]) + rng.normal(0, tint, (len(v), 1))
    return mk(v, ico.faces, col)

def seed_half(h, a=0.02, b=0.012, c=0.011, nt=12, nph=10):
    V, C, F = [], [], []
    for i in range(nt + 1):
        th = math.pi * i / nt
        for j in range(nph + 1):
            ph = math.pi * j / nph
            V.append([a * math.cos(th), b * math.sin(th) * math.cos(ph), h * c * math.sin(th) * math.sin(ph)])
            C.append(rgb(112, 72, 40) * (0.85 + 0.3 * j / nph))
    for i in range(nt):
        for j in range(nph):
            p = i * (nph + 1) + j; q = p + 1; r_ = p + nph + 1; s = r_ + 1
            F += [[p, q, r_], [q, s, r_]]
    shell = outward(mk(V, F, C))
    ring = [[a * math.cos(math.pi * i / nt), b * math.sin(math.pi * i / nt), 0] for i in range(nt + 1)]
    ring += [[a * math.cos(math.pi * i / nt), -b * math.sin(math.pi * i / nt), 0] for i in range(nt - 1, 0, -1)]
    cv = [[0, 0, 0]] + ring; cc = [rgb(205, 218, 145)] + [rgb(232, 222, 165)] * len(ring)
    cf = [[0, 1 + i, 1 + (i + 1) % len(ring)] for i in range(len(ring))]
    cap = mk(cv, cf, cc)
    f = cap.faces.copy(); fl = (cap.face_normals * np.array([0, 0, -h])).sum(1) < 0
    f[fl] = f[fl][:, ::-1]; cap = mk(cap.vertices, f, cap.visual.vertex_colors)
    return merge([shell, cap])

def export(name, m, meta):
    path = os.path.join(MD, name + '.glb'); m.export(path)
    b = m.bounds; size = (b[1] - b[0]).round(3).tolist()
    meta.append({'name': name, 'file': f'models/{name}.glb', 'triangles': int(len(m.faces)),
                 'size_m': {'x': size[0], 'y': size[1], 'z': size[2]}, 'bytes': os.path.getsize(path)})
    return m

# ----------------------------------------------------------------- models
meta, built = [], {}
def reg(name, m): built[name] = export(name, m, meta)

reg('seed_half_a', seed_half(+1)); reg('seed_half_b', seed_half(-1))
reg('seed_whole', merge([seed_half(+1), seed_half(-1)]))

# root system (soil stage) - hangs down from y=0
parts = [tube([[0, 0, 0], [0.01, -0.12, 0.005], [-0.01, -0.28, 0.01], [0.015, -0.45, -0.01]],
              [0.012, 0.009, 0.006, 0.002], 6, (225, 205, 165), (190, 165, 120))]
for k in range(7):
    y0 = -0.06 - 0.06 * k; ang = k * 2.4; L = 0.30 - 0.025 * k
    d = np.array([math.cos(ang), -0.35, math.sin(ang)]); d /= np.linalg.norm(d)
    p0 = np.array([0, y0, 0.0])
    pts = [p0 + d * L * t + np.array([0, -0.05 * t * t, 0]) for t in (0, .35, .7, 1)]
    parts.append(tube(pts, [0.005, 0.004, 0.0025, 0.001], 5, (225, 205, 165), (185, 160, 115)))
reg('roots', merge(parts))

# seedling: 12 cm, two cotyledons + first true leaves
stem = tube([[0, 0, 0], [0.006, 0.05, 0], [0.018, 0.10, 0], [0.026, 0.135, 0]], [0.0035, 0.003, 0.0026, 0.002], 6, (170, 205, 110), (140, 190, 90))
top = np.array([0.026, 0.135, 0])
reg('seedling', merge([stem,
    leaf(top, 0, 0.35, 0.045, 0.022, 0.7, (120, 185, 70), (160, 215, 95), 6, 3),
    leaf(top, math.pi, 0.35, 0.045, 0.022, 0.7, (120, 185, 70), (160, 215, 95), 6, 3),
    leaf(top + [0, 0.01, 0], math.pi / 2, 0.9, 0.03, 0.014, 0.4, (95, 165, 60), (140, 200, 85), 5, 3)]))

# young plant: 70 cm, alternate leaves
path = [[0.03 * math.sin(t * 2), 0.7 * t, 0.02 * math.cos(t * 3)] for t in np.linspace(0, 1, 8)]
parts = [tube(path, np.linspace(0.012, 0.004, 8), 6, (120, 160, 80), (130, 185, 90))]
for i in range(9):
    t = 0.18 + i * 0.09; p = [0.03 * math.sin(t * 2), 0.7 * t, 0.02 * math.cos(t * 3)]
    parts.append(leaf(p, i * 2.4, 0.55 - 0.3 * t, 0.24 - 0.12 * t, 0.085 - 0.04 * t, 0.9, (55, 120, 40), (105, 170, 60), 7, 3))
parts.append(leaf([path[-1][0], 0.7, path[-1][2]], 0.5, 1.1, 0.09, 0.04, 0.5, (95, 160, 55), (140, 200, 80), 5, 3))
reg('plant', merge(parts))

# kangkong-style (water spinach) clump: fanning stems with lance leaves
parts = []
for s in range(6):
    yaw = s * 1.05 + rng.uniform(-.2, .2); lean = 0.25 + 0.12 * (s % 3); H = 0.55 + 0.12 * (s % 2)
    pts = [[math.cos(yaw) * lean * H * t * t * 1.4, H * t, math.sin(yaw) * lean * H * t * t * 1.4] for t in np.linspace(0, 1, 6)]
    parts.append(tube(pts, np.linspace(0.009, 0.004, 6), 6, (150, 190, 110), (120, 175, 85)))
    for i in range(6):
        t = 0.3 + i * 0.13; p = pts[min(5, int(t * 5))]
        parts.append(leaf(p, yaw + (i % 2) * math.pi + i * 0.6, 0.6, 0.16, 0.05, 0.8, (50, 125, 45), (100, 180, 70), 6, 3, 0.2, 0.6))
reg('kangkong', merge(parts))

# grass tuft
parts = []
for i in range(11):
    yaw = rng.uniform(0, 2 * math.pi); L = rng.uniform(0.15, 0.32)
    parts.append(leaf([rng.normal(0, .015), 0, rng.normal(0, .015)], yaw, rng.uniform(1.0, 1.35), L, 0.014, rng.uniform(0.7, 1.4), (60, 110, 35), (140, 190, 70), 5, 2, 0))
reg('grass_tuft', merge(parts))

# rock
reg('rock', blob([0, 0.05, 0], 0.12, (130, 120, 108), 0.6, 1, 0.25, 8))

# bush
reg('bush', merge([blob([0.0, 0.28, 0.0], 0.5, (60, 125, 55), 0.75), blob([0.35, 0.2, 0.1], 0.32, (70, 135, 60), 0.75),
                   blob([-0.3, 0.22, -0.15], 0.34, (55, 118, 50), 0.75), blob([0.05, 0.2, -0.38], 0.3, (65, 130, 58), 0.75)]))

# sapling (1.6 m)
tr = tube([[0, 0, 0], [0.02, 0.5, 0], [-0.01, 1.0, 0.02], [0.0, 1.35, 0]], [0.04, 0.03, 0.02, 0.008], 7, (105, 78, 55), (85, 62, 44))
reg('tree_young', merge([tr, blob([0, 1.45, 0], 0.55, (75, 150, 65)), blob([0.3, 1.1, 0.1], 0.32, (85, 160, 70)), blob([-0.28, 1.2, -0.1], 0.34, (70, 142, 62))]))

# broadleaf tree (~6 m)
trunk = [[0.0, 0, 0], [0.08, 1.0, 0.03], [-0.05, 2.0, 0.05], [0.0, 3.0, 0.0], [0.06, 3.9, 0.0]]
parts = [tube(trunk, [0.24, 0.19, 0.15, 0.11, 0.06], 8, (92, 68, 48), (74, 55, 40))]
for k in range(5):
    ang = k * 1.26 + 0.4; y0 = 2.3 + 0.35 * k; d = np.array([math.cos(ang), 0.8, math.sin(ang)]); d /= np.linalg.norm(d)
    p0 = np.array(trunk[min(4, 2 + k // 2)], float); p0[1] = y0
    pts = [p0 + d * 1.5 * t for t in (0, .5, 1)]
    parts.append(tube(pts, [0.07, 0.045, 0.02], 6, (80, 60, 42), (70, 52, 38)))
    parts.append(blob(pts[-1] + np.array([0, 0.35, 0]), 1.05 + 0.15 * (k % 2), (70 + 6 * (k % 3), 145, 60), 0.78))
parts += [blob([0.1, 4.7, 0], 1.7, (78, 155, 66), 0.8), blob([0, 3.4, 0.2], 1.2, (62, 132, 55), 0.7)]
reg('tree_broadleaf', merge(parts))

# pine / conifer (~7 m)
parts = [tube([[0, 0, 0], [0.03, 2.5, 0], [0, 5.2, 0.02]], [0.2, 0.12, 0.03], 8, (88, 64, 46), (70, 52, 38))]
for i in range(6):
    y = 1.3 + 0.95 * i; R = 1.7 - 0.24 * i; Hh = 1.7
    g = 70 + 6 * i
    parts.append(tube([[0, y, 0], [0, y + Hh, 0]], [R, 0.001], 9, (28, g, 52), (35, g + 20, 60)))
reg('tree_pine', merge(parts))

# ----------------------------------------------------------------- textures
def fnoise(size, beta=2.0, seed=0, stretch=(1, 1)):
    r = np.random.default_rng(seed); f = np.fft.fft2(r.normal(size=(size, size)))
    fy = np.fft.fftfreq(size)[:, None] * stretch[0]; fx = np.fft.fftfreq(size)[None, :] * stretch[1]
    d = np.sqrt(fx ** 2 + fy ** 2); d[0, 0] = 1; f = f / d ** (beta / 2); f[0, 0] = 0
    n = np.real(np.fft.ifft2(f)); return (n - n.min()) / (n.max() - n.min())

def mix(c0, c1, t): return np.array(c0, float)[None, None] * (1 - t[..., None]) + np.array(c1, float)[None, None] * t[..., None]
def save(arr, name, q=90):
    Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(os.path.join(TD, name), quality=q)
def normal_from(h, s=6.0):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * s; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * s
    n = np.dstack([-dx, -dy, np.ones_like(h)]); n /= np.linalg.norm(n, axis=2, keepdims=True)
    return (n * 0.5 + 0.5) * 255

S = 1024
big, fine = fnoise(S, 2.4, 1), fnoise(S, 1.0, 2)
sp = np.zeros((S, S)); sp[rng.integers(0, S, 2200), rng.integers(0, S, 2200)] = 1
sp = np.array(Image.fromarray((sp * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.4))) / 255.0; sp = np.clip(sp * 14, 0, 1)
soil = mix((58, 38, 26), (112, 82, 56), 0.65 * big + 0.35 * fine) + (sp[..., None] * 38) + (fine[..., None] - .5) * 18
save(soil, 'soil_albedo.jpg')
h = 0.55 * big + 0.35 * fine + 0.25 * sp; save(normal_from(h, 7), 'soil_normal.png')
save(np.dstack([(0.78 + 0.17 * fine) * 255] * 3), 'soil_roughness.jpg')
bk = fnoise(S, 2.2, 5, (0.1, 1.0)); bk2 = fnoise(S, 1.2, 6, (0.2, 1.0))
save(mix((48, 36, 28), (118, 92, 70), 0.7 * bk + 0.3 * bk2), 'bark_albedo.jpg')
save(normal_from(0.7 * bk + 0.3 * bk2, 9), 'bark_normal.png')
gr = fnoise(S, 2.0, 8); bl = fnoise(S, 0.9, 9, (0.08, 1.0))
save(mix((46, 92, 38), (118, 160, 66), 0.5 * gr + 0.5 * bl), 'ground_grass_albedo.jpg')

W, H = 1024, 2048
warp = np.array(Image.fromarray((fnoise(1024, 2.6, 11) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)) / 255.0
yy = np.arange(H)[:, None] / H + (warp - 0.5) * 0.07
stops = [0, .12, .16, .38, .46, .70, .78, 1.0]
cols = np.array([(38, 26, 18), (46, 32, 22), (88, 62, 42), (92, 66, 45), (128, 98, 68), (124, 94, 66), (150, 118, 86), (140, 108, 80)], float)
img = np.dstack([np.interp(yy, stops, cols[:, c]) for c in range(3)])
gn = np.array(Image.fromarray((fnoise(1024, 1.0, 12) * 255).astype(np.uint8)).resize((W, H), Image.BICUBIC)) / 255.0
img += (gn[..., None] - 0.5) * 34
im = Image.fromarray(np.clip(img, 0, 255).astype(np.uint8)); dr = ImageDraw.Draw(im, 'RGBA')
for _ in range(190):
    y = rng.uniform(0.1, 1) ** 0.8 * H; sz = rng.uniform(4, 16 + 30 * y / H); x = rng.uniform(0, W)
    g = int(rng.uniform(120, 185)); dr.ellipse([x - sz, y - sz * .7, x + sz, y + sz * .7], fill=(g, g - 8, g - 18, 235), outline=(60, 45, 35, 200))
for _ in range(70):
    x, y = rng.uniform(0, W), 0.0; pts = [(x, y)]
    for _s in range(int(rng.integers(8, 26))):
        x += rng.normal(0, 14); y += rng.uniform(14, 34); pts.append((x, y))
    dr.line(pts, fill=(226, 208, 170, 150), width=int(rng.integers(1, 4)))
im.save(os.path.join(TD, 'soil_cross_section.jpg'), quality=90)

yy_, xx_ = np.mgrid[-1:1:256j, -1:1:256j]; g = np.exp(-(xx_ ** 2 + yy_ ** 2) * 4.5)
Image.fromarray(np.dstack([np.full((256, 256), 255), np.full((256, 256), 244), np.full((256, 256), 200), g * 255]).astype(np.uint8)).save(os.path.join(TD, 'glow_particle.png'))
Image.fromarray(np.dstack([np.zeros((256, 256)), np.zeros((256, 256)), np.zeros((256, 256)), g * 140]).astype(np.uint8)).save(os.path.join(TD, 'soft_shadow.png'))

# ----------------------------------------------------------------- layouts
def scatter(n, r0, r1, mind):
    pts, tries = [], 0
    while len(pts) < n and tries < n * 300:
        tries += 1; r = math.sqrt(rng.uniform(r0 ** 2, r1 ** 2)); a = rng.uniform(0, 2 * math.pi)
        p = (r * math.cos(a), r * math.sin(a))
        if all((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 > mind ** 2 for q in pts): pts.append(p)
    return pts

def inst(asset, p, s, g0, span):
    return {'asset': asset, 'x': round(p[0], 3), 'z': round(p[1], 3), 'scale': round(s, 3), 'rotY': round(float(rng.uniform(0, 6.283)), 3),
            'growStart': round(g0, 3), 'growEnd': round(min(0.999, g0 + span), 3)}

F = []
for p in scatter(170, 5, 34, 2.7):
    r = math.hypot(*p); k = rng.random(); a = 'tree_broadleaf' if k < .5 else 'tree_pine' if k < .82 else 'tree_young'
    F.append(inst(a, p, float(rng.uniform(0.8, 1.3)), 0.66 + 0.27 * r / 34 + float(rng.uniform(0, .02)), 0.07))
for p in scatter(70, 2.5, 32, 1.3): F.append(inst('bush', p, float(rng.uniform(0.7, 1.3)), 0.64 + 0.26 * math.hypot(*p) / 32, 0.05))
for p in scatter(14, 2, 30, 2.0): F.append(inst('rock', p, float(rng.uniform(0.8, 3.0)), 0.6, 0.0))
P = []
for p in scatter(22, 0.7, 4.2, 0.55):
    P.append(inst('kangkong' if rng.random() < .5 else 'plant', p, float(rng.uniform(.75, 1.2)), 0.6 + 0.12 * math.hypot(*p) / 4.2, 0.06))
for p in scatter(150, 0.35, 7, 0.3): P.append(inst('grass_tuft', p, float(rng.uniform(.7, 1.4)), 0.6 + 0.2 * math.hypot(*p) / 7, 0.05))
json.dump({'note': 'x/z metres, ground at y=0. scale 1 = native model size. growStart/growEnd = scroll progress window (0-1) in which scale eases 0 -> scale.', 'instances': F}, open(os.path.join(DD, 'forest_layout.json'), 'w'), indent=1)
json.dump({'note': 'Stage 5 (more plants) layout. Same format as forest_layout.json.', 'instances': P}, open(os.path.join(DD, 'plants_layout.json'), 'w'), indent=1)

manifest = {
 'project': 'Seed to Forest', 'units': 'metres, +Y up, ground surface y=0, soil below',
 'models': meta,
 'textures': sorted(os.listdir(TD)),
 'stages': [
  {'id': 'soil', 'from': 0.00, 'to': 0.15, 'title': 'It starts underground.'},
  {'id': 'seed', 'from': 0.15, 'to': 0.30, 'title': 'One seed. Everything inside.'},
  {'id': 'seedling', 'from': 0.30, 'to': 0.45, 'title': 'It reaches for light.'},
  {'id': 'plant', 'from': 0.45, 'to': 0.60, 'title': 'Roots hold. Leaves open.'},
  {'id': 'more_plants', 'from': 0.60, 'to': 0.80, 'title': 'Then it spreads.'},
  {'id': 'forest', 'from': 0.80, 'to': 1.00, 'title': "I grow things. Let's build yours."}],
 'camera_keyframes': [
  {'p': 0.00, 'pos': [0, -0.6, 3.2], 'look': [0, -1.0, 0]},
  {'p': 0.15, 'pos': [0, -1.1, 1.4], 'look': [0, -1.2, 0]},
  {'p': 0.30, 'pos': [0, -1.15, 0.5], 'look': [0, -1.2, 0]},
  {'p': 0.45, 'pos': [0, -0.2, 0.9], 'look': [0, 0.05, 0]},
  {'p': 0.60, 'pos': [0.6, 0.6, 1.8], 'look': [0, 0.4, 0]},
  {'p': 0.80, 'pos': [2.5, 1.8, 5.0], 'look': [0, 0.5, 0]},
  {'p': 1.00, 'pos': [14, 12, 22], 'look': [0, 3, 0]}],
 'camera_note': 'Interpolate pos and look separately with CatmullRomCurve3, sampled by damped scroll progress. These are starting values: tune visually.',
 'placement': {'seed_centre': [0, -1.2, 0], 'seed_whole_length_m': 0.04,
               'roots': 'roots.glb hangs below its origin; parent it at the seed position and scale 0 -> 1 during stage 3-4',
               'seedling_origin': 'seedling.glb base at the seed position (0,-1.2,0); it grows up through y=0 during stage 3',
               'soil_block': 'Box 8m wide, 4m deep, top at y=0, front face textured with soil_cross_section.jpg; fade it out as the camera passes above ground and show a ground plane (ground_grass_albedo.jpg) instead.'},
 'palette': {'soil_dark': '#2e1f16', 'soil': '#5a4030', 'dawn_gold': '#f2c46b', 'leaf': '#5fa84a', 'forest_deep': '#1f4a35', 'sky_top': '#7fb7e6', 'sky_horizon': '#f6e7c1', 'fog_forest': '#bcd8c6'},
 'light_keyframes': [
  {'p': 0.00, 'ambient': 0.15, 'sun': 0.0, 'sun_color': '#ffd9a0', 'fog': '#1a120d'},
  {'p': 0.30, 'ambient': 0.25, 'sun': 0.1, 'sun_color': '#ffd9a0', 'fog': '#2a1d14'},
  {'p': 0.45, 'ambient': 0.5, 'sun': 0.9, 'sun_color': '#ffcf8a', 'fog': '#f0d9a8'},
  {'p': 0.80, 'ambient': 0.6, 'sun': 1.3, 'sun_color': '#fff1d0', 'fog': '#cfe3d2'},
  {'p': 1.00, 'ambient': 0.6, 'sun': 1.4, 'sun_color': '#fff4dc', 'fog': '#bcd8c6'}]}
json.dump(manifest, open(os.path.join(DD, 'manifest.json'), 'w'), indent=1)
print('models', [(m['name'], m['triangles'], m['size_m']['y']) for m in meta])

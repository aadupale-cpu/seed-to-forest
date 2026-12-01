#!/usr/bin/env python3
"""Upgrade Seed to Forest textures to crisp HD stylized low-poly quality using Pillow."""
import math
import os
import random
from PIL import Image, ImageDraw, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
TD = os.path.normpath(os.path.join(HERE, '..', 'public', 'assets', 'textures'))
os.makedirs(TD, exist_ok=True)
rng = random.Random(202612)


def build_soil_cross_section():
    W, H = 1536, 3072
    img = Image.new('RGB', (W, H), (36, 24, 16))
    dr = ImageDraw.Draw(img, 'RGBA')

    # Rich layered geological soil strata bands (topsoil -> humus -> loam -> clay -> mineral subsoil)
    stops = [
        (0.00, (28, 18, 12)),
        (0.09, (40, 27, 18)),
        (0.16, (68, 46, 30)),
        (0.32, (86, 60, 40)),
        (0.46, (108, 78, 52)),
        (0.64, (124, 92, 62)),
        (0.82, (138, 106, 74)),
        (1.00, (126, 94, 66)),
    ]

    def sample_stop(t):
        for i in range(len(stops) - 1):
            t0, c0 = stops[i]
            t1, c1 = stops[i + 1]
            if t0 <= t <= t1:
                k = (t - t0) / max(1e-6, t1 - t0)
                return tuple(int(c0[c] + (c1[c] - c0[c]) * k) for c in range(3))
        return stops[-1][1]

    # Wavy horizontal strata ribbons
    for y in range(0, H, 4):
        base_t = y / H
        col = sample_stop(base_t)
        dr.rectangle([0, y, W, y + 4], fill=col)

    # Organic wavy geological strata bands for crisp low-poly / painterly depth
    for band in range(18):
        by = int((0.06 + band * 0.052) * H)
        amp = rng.uniform(14, 38)
        freq = rng.uniform(0.0025, 0.0065)
        phase = rng.uniform(0, math.tau)
        pts = [(0, by)]
        for x in range(0, W + 48, 48):
            yy = by + int(math.sin(x * freq + phase) * amp + math.cos(x * freq * 2.1) * amp * 0.35)
            pts.append((x, yy))
        pts.extend([(W, by + 110), (0, by + 110)])
        base_c = sample_stop(min(1.0, by / H))
        delta = rng.randint(-14, 14)
        fill = tuple(max(0, min(255, c + delta)) for c in base_c) + (115,)
        dr.polygon(pts, fill=fill)

    # Crisp faceted mineral flecks & soil crumbs
    for _ in range(4200):
        x = rng.randint(0, W)
        y = rng.randint(0, H)
        r = rng.randint(2, 7)
        tone = rng.randint(-28, 30)
        base_c = sample_stop(y / H)
        c = tuple(max(0, min(255, ch + tone)) for ch in base_c) + (rng.randint(85, 175),)
        dr.polygon([(x, y - r), (x + r, y), (x, y + r), (x - r, y)], fill=c)

    # Low-poly faceted pebbles (more dense deeper down, leaving seed pocket clean near center-upper-mid)
    for _ in range(260):
        fy = rng.random() ** 0.85
        y = int((0.12 + 0.86 * fy) * H)
        x = rng.randint(0, W)
        # Keep pocket around seed (x~0.5, y~0.30) cleaner
        if math.hypot((x - W * 0.5) / W, (y - H * 0.30) / H) < 0.11:
            continue
        rx = rng.uniform(10, 26 + 34 * fy)
        ry = rx * rng.uniform(0.55, 0.8)
        sides = rng.randint(5, 7)
        pts = []
        rot = rng.uniform(0, math.tau)
        for s in range(sides):
            a = rot + (math.tau * s) / sides
            rr = 0.82 + rng.random() * 0.32
            pts.append((x + math.cos(a) * rx * rr, y + math.sin(a) * ry * rr))
        g = rng.randint(118, 178)
        # Top-lit rock facet + shaded rim
        dr.polygon(pts, fill=(g, g - 8, g - 16, 235), outline=(54, 40, 30, 210))
        # Highlight facet on upper half
        hi_pts = [pts[0], pts[1], pts[2], (x, y)]
        dr.polygon(hi_pts, fill=(min(255, g + 26), min(255, g + 18), min(255, g + 8), 120))

    # Rich root fiber network descending from topsoil (top of image)
    for _ in range(95):
        x = rng.uniform(0, W)
        y = 0.0
        pts = [(x, y)]
        steps = rng.randint(10, 28)
        w = rng.randint(2, 5)
        for s in range(steps):
            x += rng.gauss(0, 18)
            y += rng.uniform(18, 42)
            pts.append((x, y))
        dr.line(pts, fill=(228, 210, 172, rng.randint(110, 175)), width=w)
        # Delicate side branch
        if len(pts) > 6:
            bx, by = pts[rng.randint(3, len(pts) - 3)]
            bpts = [(bx, by)]
            side = rng.choice([-1, 1])
            for _ in range(rng.randint(3, 6)):
                bx += side * rng.uniform(10, 24)
                by += rng.uniform(12, 26)
                bpts.append((bx, by))
            dr.line(bpts, fill=(214, 194, 154, 115), width=max(1, w - 1))

    img = img.filter(ImageFilter.GaussianBlur(radius=0.5))
    img.save(os.path.join(TD, 'soil_cross_section.jpg'), quality=92)
    print('Upgraded soil_cross_section.jpg -> 1536x3072')


def build_ground_grass():
    S = 2048
    img = Image.new('RGB', (S, S), (72, 122, 50))
    dr = ImageDraw.Draw(img, 'RGBA')

    # Low-poly dappled meadow facets (seamless wraparound via 3x3 tiling of each patch)
    for _ in range(280):
        cx = rng.randint(0, S)
        cy = rng.randint(0, S)
        r = rng.randint(55, 190)
        sides = rng.randint(5, 7)
        col = (
            rng.randint(56, 108),
            rng.randint(106, 158),
            rng.randint(40, 68),
            rng.randint(40, 95),
        )
        base_pts = []
        rot = rng.uniform(0, math.tau)
        for s in range(sides):
            a = rot + (math.tau * s) / sides
            rr = r * (0.72 + rng.random() * 0.45)
            base_pts.append((math.cos(a) * rr, math.sin(a) * rr))
        for ox in (-S, 0, S):
            for oy in (-S, 0, S):
                pts = [(cx + ox + px, cy + oy + py) for px, py in base_pts]
                dr.polygon(pts, fill=col)

    # Fine stylized grass blade strokes
    for _ in range(9500):
        x = rng.randint(0, S)
        y = rng.randint(0, S)
        dx = rng.randint(-8, 8)
        dy = rng.randint(-18, -6)
        c = (rng.randint(74, 146), rng.randint(128, 192), rng.randint(44, 78), rng.randint(70, 145))
        dr.line([(x, y), (x + dx, y + dy)], fill=c, width=rng.randint(1, 3))

    # Tiny wildflower flecks (warm buttercup & white clover dots)
    for _ in range(240):
        x = rng.randint(0, S)
        y = rng.randint(0, S)
        r = rng.randint(2, 4)
        fc = rng.choice([(248, 228, 128, 185), (242, 246, 232, 175), (218, 236, 144, 165)])
        dr.ellipse([x - r, y - r, x + r, y + r], fill=fc)

    img = img.filter(ImageFilter.GaussianBlur(radius=0.6))
    img.save(os.path.join(TD, 'ground_grass_albedo.jpg'), quality=90)
    print('Upgraded ground_grass_albedo.jpg -> 2048x2048')


def build_glow_particle():
    S = 512
    img = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    px = img.load()
    half = S / 2.0
    for y in range(S):
        dy = (y - half) / half
        for x in range(S):
            dx = (x - half) / half
            d = math.hypot(dx, dy)
            if d < 1.0:
                falloff = math.pow(1.0 - d, 2.6)
                core = math.pow(max(0.0, 1.0 - d * 2.2), 3.0)
                a = min(255, int((falloff * 0.85 + core * 0.45) * 255))
                px[x, y] = (255, 246, 220, a)
    img.save(os.path.join(TD, 'glow_particle.png'))
    print('Upgraded glow_particle.png -> 512x512')


if __name__ == '__main__':
    build_soil_cross_section()
    build_ground_grass()
    build_glow_particle()

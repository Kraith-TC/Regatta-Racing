#!/usr/bin/env python3
"""Prepare Ken's generated images for the game: remove the small AI sparkle mark in the corner,
trim transparent margins, shrink and save as webp into assets/images/ (+ manifest.json with sizes).
Usage: python3 scripts/prep-images.py <folder with the Gemini_Generated_Image_*.png files>"""
import sys, glob, json, os
from PIL import Image, ImageFilter
import numpy as np

SRC = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'images')
# id fragment of the Gemini file name -> (name, max size px, webp quality)
MAP = {
  'rha2fr': ('boat-speed', 720, 88), 'sema5m': ('boat-boost', 760, 88), 'ee7bb5': ('boat-cat', 720, 88),
  'ui136j': ('boat-jetski', 640, 88), 'nnoyun': ('boat-sail', 640, 88), 'hv703p': ('boat-duck', 640, 88),
  'k5pyf5': ('bow-shark', 420, 88), 'q4l9yc': ('bow-dragon', 420, 88), 'pjmok1': ('back-twin', 420, 88),
  'gccz5c': ('icon-shield', 256, 88), 'r0otjn': ('icon-rocket', 256, 88), 'ki9qwh': ('splash', 512, 85),
  'hvtvks': ('island-1', 640, 85), 'xgbi6p': ('banner-finish', 2048, 85), 'r8g95i': ('sky', 2048, 78), 'vwp48v': ('water', 512, 80), '6w5i5m': ('foam', 256, 88),
  # second batch: spiked mine, pieces for the garage, finale pictures, effects
  '6hbcxh': ('icon-mine', 256, 88), 'cvjwio': ('hat-crown', 300, 88), 'te7wlm': ('hat-pirate', 300, 88), 'f7zgxh': ('hat-cap', 300, 88),
  'gm5n97': ('hat-helmet', 300, 88), '3jqlgd': ('back-fan', 420, 88), '6uqlal': ('boom', 512, 85), 'ba11vy': ('rocket-fly', 320, 88),
  # third batch: 2x2 sheets of four parts each (top-left, top-right, bottom-left, bottom-right)
  'mw7k1s': ('GRID:hat-wizard,hat-nonla,hat-astronaut,hat-dino', 300, 88), 'qxk26v': ('GRID:hat-shark,hat-cowboy,hat-straw,hat-viking', 300, 88),
  'ab3z9i': ('GRID:hat-party,hat-captain,hat-grad,hat-propeller', 300, 88),
  '8xl78h': ('GRID:bow-narwhal,bow-tiger,bow-hammerhead,bow-dolphin', 420, 88), 'hgdrdq': ('GRID:bow-penguin,bow-icebreaker,bow-cannon,bow-lotus', 420, 88),
  'y7vqpt': ('GRID:bow-ram,bow-unicorn,bow-swordfish,bow-croc', 420, 88),
  'jdknk3': ('GRID:back-jet,back-rocket,back-paddle,back-dragontail', 420, 88), 'b4trol': ('GRID:back-outboard,back-pedal,back-ice,back-gold', 420, 88),
  'g9uo5n': ('GRID:back-hover,back-nitro,back-v8,back-eco', 420, 88),
  'uuuhzs': ('trophy', 420, 90), 'dc6goy': ('podium', 640, 88), 'iybmbd': ('MEDALS', 400, 90), 'imvu0z': ('FLAGS', 200, 88),
}
def clean_corner(im):
    w, h = im.size; box = (int(w * .80), int(h * .84), int(w * .97), int(h * .97))
    a = np.array(im)
    if im.mode == 'RGBA' and a[..., 3].min() < 250:
        a[box[1]:box[3], box[0]:box[2], 3] = 0
        return Image.fromarray(a)
    # opaque picture (water, sky): paint the spot with a patch taken from further left, feathered
    pw, ph = box[2] - box[0], box[3] - box[1]
    src = a[box[1]:box[3], box[0] - pw - 40:box[2] - pw - 40, :3].astype(float)
    m = np.zeros((ph, pw)); m[8:-8, 8:-8] = 1
    m = np.array(Image.fromarray((m * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(10))) / 255.
    dst = a[box[1]:box[3], box[0]:box[2], :3].astype(float)
    a[box[1]:box[3], box[0]:box[2], :3] = (src * m[..., None] + dst * (1 - m[..., None])).astype('uint8')
    return Image.fromarray(a)
def key_magenta(im):
    """flat magenta background -> transparent (soft edge, magenta fringe removed)"""
    a = np.array(im).astype(float); r, g, b = a[..., 0], a[..., 1], a[..., 2]
    m = np.minimum(r, b) - g
    al = 1 - np.clip((m - 70) / 110, 0, 1)
    fr = m > 40
    cap = g + 40
    a[..., 0] = np.where(fr, np.minimum(r, cap), r); a[..., 2] = np.where(fr, np.minimum(b, cap), b)
    a[..., 3] = a[..., 3] * al
    return Image.fromarray(a.astype('uint8'))
def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
    return im.crop(bb) if bb else im
def save(name, im, mx, q, man):
    im.thumbnail((mx, mx), Image.LANCZOS); p = os.path.join(OUT, name + '.webp'); im.save(p, 'WEBP', quality=q, method=6)
    man[name] = [im.size[0], im.size[1]]; print(f'{name:14s} {im.size}  {os.path.getsize(p) // 1024} KB')
def components(mask):
    """8-connected components of a boolean mask -> list of (pixel list, bbox)"""
    h, w = mask.shape; seen = np.zeros_like(mask); out = []
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]: continue
        st = [(y0, x0)]; seen[y0, x0] = True; px = []
        while st:
            y, x = st.pop(); px.append((y, x))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    yy, xx = y + dy, x + dx
                    if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not seen[yy, xx]: seen[yy, xx] = True; st.append((yy, xx))
        ys = [p[0] for p in px]; xs = [p[1] for p in px]; out.append((px, (min(xs), min(ys), max(xs), max(ys))))
    return out
def split_grid(im, names, mx, q, man):
    """2x2 sheet -> four parts. Drops the grey divider lines some sheets have and the small AI sparkle in the corner."""
    a = np.array(im); h, w = a.shape[:2]; al = a[..., 3]
    vline, hline = (al[:, w // 2 - 2:w // 2 + 2] > 10).all(), (al[h // 2 - 2:h // 2 + 2, :] > 10).all()
    if vline: al[:, w // 2 - 6:w // 2 + 6] = 0
    if hline: al[h // 2 - 6:h // 2 + 6, :] = 0
    # the sparkle is translucent and whitish; solid parts of a drawing are not
    by0, bx0 = int(h * .78), int(w * .78); box = a[by0:, bx0:]
    spark = (box[..., 3] < 215) & (box[..., :3].min(axis=2) > 120); box[spark, 3] = 0
    im = Image.fromarray(a)
    for i, nm in enumerate(names):
        c, r = i % 2, i // 2
        save(nm, trim(im.crop((c * w // 2, r * h // 2, (c + 1) * w // 2, (r + 1) * h // 2))), mx, q, man)
man = json.load(open(os.path.join(OUT, 'manifest.json'))) if os.path.exists(os.path.join(OUT, 'manifest.json')) else {}
for f in sorted(glob.glob(os.path.join(SRC, '*Gemini_Generated_Image_*.png'))):
    key = next((k for k in MAP if k in os.path.basename(f)), None)
    if not key: print('skip', f); continue
    name, mx, q = MAP[key]; im = Image.open(f).convert('RGBA')
    if name.startswith('GRID:'): split_grid(im, name[5:].split(','), mx, q, man); continue
    if name in ('trophy', 'podium', 'MEDALS'): im = key_magenta(im)
    if name == 'MEDALS':
        im = clean_corner(im); w, h = im.size
        for i, nm in enumerate(('medal-silver', 'medal-bronze')): save(nm, trim(im.crop((i * w // 2, 0, (i + 1) * w // 2, h))), mx, q, man)
        continue
    if name == 'FLAGS':
        im = clean_corner(im); w, h = im.size
        for i, nm in enumerate(('star', 'heart', 'bolt', 'smile', 'crown', 'anchor', 'paw', 'music')):
            c, r = i % 4, i // 4; save('flag-' + nm, trim(im.crop((c * w // 4, r * h // 2, (c + 1) * w // 4, (r + 1) * h // 2))), mx, q, man)
        continue
    if name not in ('banner-finish', 'sky', 'water'): im = clean_corner(im)
    elif name == 'water': im = clean_corner(im)
    if name not in ('sky', 'water'):
        bb = im.getchannel('A').point(lambda v: 255 if v > 10 else 0).getbbox()
        if bb: im = im.crop(bb)
    else: im = im.convert('RGB')
    save(name, im, mx, q, man)
json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w'), indent=1)

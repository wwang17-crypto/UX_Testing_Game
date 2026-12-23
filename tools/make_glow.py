"""Build night-window glow masks for the painted buildings (v1.3).
For each house_v_X.jpg and its Gemini 'lit' twin lit_v_X.jpg (same picture, windows lit), keep only the pixels that got
much brighter and warm, and write assets/house_glow_X.jpg: the green background of the day image untouched (so build_assets
keys and trims it to exactly the same box), black where nothing glows, the warm light where a window glows.
Usage: python3 tools/make_glow.py   then   python3 tools/build_assets.py"""
import pathlib
from PIL import Image, ImageFilter, ImageChops
A = pathlib.Path(__file__).resolve().parent.parent / 'assets'
for day in sorted(A.glob('house_v_*.jpg')):
    n = day.stem[len('house_v_'):]; lit = A / f'lit_v_{n}.jpg'
    if not lit.exists(): continue
    d = Image.open(day).convert('RGB'); l = Image.open(lit).convert('RGB').resize(d.size, Image.LANCZOS)
    dp, lp = d.load(), l.load(); W, H = d.size
    mask = Image.new('L', d.size, 0); mp = mask.load()
    for y in range(H):
        for x in range(W):
            r, g, b = lp[x, y]; R, G, B = dp[x, y]
            gain = (r + g) - (R + G)
            if gain > 90 and r > 170 and g > 110 and b < 170 and not (G > R + 30 and G > B + 30): mp[x, y] = min(255, gain)
    mask = mask.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1.2))
    glow = ImageChops.multiply(l, Image.merge('RGB', [mask] * 3))
    out = d.copy(); op, gp = out.load(), glow.load()
    for y in range(H):
        for x in range(W):
            R, G, B = dp[x, y]
            if not (G > R + 30 and G > B + 30): op[x, y] = gp[x, y]  # building pixels: glow or black; green background kept
    out.save(A / f'house_glow_{n}.jpg', quality=90)
    print(n, 'glow px', sum(1 for v in mask.getdata() if v > 40))

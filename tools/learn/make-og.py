#!/usr/bin/env python3
"""Generates the 1200x630 Open Graph cards for /learn/ (hub + ten modules) into landing/assets/og/.
Run from the repo root: python3 tools/learn/make-og.py   (needs Pillow and DejaVu Sans)."""
import json, os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, "landing", "assets", "og")
os.makedirs(OUT, exist_ok=True)
data = json.load(open(os.path.join(ROOT, "tools", "learn", "modules.json")))
BOLD = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"
REG = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
logo = Image.open(os.path.join(ROOT, "landing", "assets", "logo.png")).convert("RGBA").resize((88, 88))

def hexrgb(h): h = h.lstrip("#"); return tuple(int(h[i:i+2], 16) for i in (0, 2, 4))

def wrap(d, text, font, width):
    words, lines, cur = text.split(), [], ""
    for w in words:
        t = (cur + " " + w).strip()
        if d.textlength(t, font=font) > width and cur: lines.append(cur); cur = w
        else: cur = t
    if cur: lines.append(cur)
    return lines

def card(name, kicker, title, sub, accent):
    W, H = 1200, 630
    img = Image.new("RGB", (W, H), (5, 7, 13))
    px = img.load()
    for y in range(H):
        for x in range(0, W):
            dx, dy = (x - W / 2) / W, (y + 120) / H
            t = min(1.0, (dx * dx + dy * dy) ** 0.5 * 1.15)
            px[x, y] = (int(14 + (5 - 14) * t), int(26 + (7 - 26) * t), int(43 + (13 - 43) * t))
    d = ImageDraw.Draw(img)
    for i in range(70):
        x, y = (i * 193) % W, (i * 389) % H
        d.rectangle([x, y, x + 2, y + 2], fill=(150, 160, 175))
    d.rounded_rectangle([24, 24, W - 24, H - 24], radius=28, outline=hexrgb(accent), width=4)
    img.paste(logo, (70, 62), logo)
    d.text((176, 84), "StellarTimeLock Learn", font=ImageFont.truetype(BOLD, 34), fill=(231, 235, 243))
    d.text((70, 196), kicker.upper(), font=ImageFont.truetype(BOLD, 30), fill=hexrgb(accent))
    f = ImageFont.truetype(BOLD, 66)
    y = 250
    for line in wrap(d, title, f, W - 140)[:3]:
        d.text((70, y), line, font=f, fill=(231, 235, 243)); y += 82
    fs = ImageFont.truetype(REG, 32)
    for line in wrap(d, sub, fs, W - 140)[:2]:
        d.text((70, y + 14), line, font=fs, fill=(160, 169, 188)); y += 44
    d.text((70, H - 84), "stellartimelock.com/learn/", font=ImageFont.truetype(BOLD, 30), fill=(212, 175, 55))
    img.save(os.path.join(OUT, name), optimize=True)

card("learn-hub.png", "Crypto Learning Modules", data["seo"]["hubTitle"], "Ten plain-English courses. Short lessons, then a quiz.", "#14b8a6")
for m in data["modules"]:
    card("learn-%s.png" % m["id"], "Module %d of %d" % (m["num"], len(data["modules"])), m["seo"]["title"], "%d short pages and a %d-question quiz" % (len(m["pages"]), len(m["quiz"])), m["accent"])
print("wrote", len(os.listdir(OUT)), "cards to", OUT)

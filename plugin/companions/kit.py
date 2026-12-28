"""What the generators of Chip, Scout, Scratch and Chief share: strokes, the pack check, the preview.

Quibble's generator stands alone on purpose: it is the example that
companion-create reads, and a person's pack has no kit beside it.
"""
import base64
import json
import math
import re
import sys
import xml.etree.ElementTree as ET

NS = "{http://www.w3.org/2000/svg}"
INK, WHITE = "#2b1d14", "#ffffff"
BLINK = (".eyes{transform-box:fill-box;transform-origin:center;animation:bl 4.5s infinite}"
         "@keyframes bl{0%,91%,97%,100%{transform:none}94%{transform:scaleY(.1)}}")
WOBBLE = ".b{animation:wob 1.4s ease-in-out infinite alternate}@keyframes wob{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}"
BREATHE = ".b{animation:br 3.2s ease-in-out infinite}@keyframes br{50%{transform:scale(1.015,1.03)}}"


def line(d, w=4.5, colour=INK, extra=""):
    return f'<path d="{d}" fill="none" stroke="{colour}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{extra}/>'


def dot(x, y, r):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/><circle cx="{x - 2}" cy="{y - 2.5}" r="{r * .3:.1f}" fill="{WHITE}"/>'


def star(cx, cy, n, outer, inner):
    pts = []
    for i in range(2 * n):
        a, r = math.pi * i / n - math.pi / 2, inner if i % 2 else outer
        pts.append(f"{cx + r * math.cos(a):.1f},{cy + r * math.sin(a):.1f}")
    return " ".join(pts)


def dizzy(xs, y):
    """Spinning spiral eyes, and the style that spins them."""
    def spiral(cx):
        pts = [(cx + 8 * i / 60 * math.cos(math.pi * i / 12), y + 8 * i / 60 * math.sin(math.pi * i / 12)) for i in range(61)]
        return line("M" + " L".join(f"{px:.1f},{py:.1f}" for px, py in pts), 3)
    css = ".sp{transform-box:fill-box;transform-origin:center;animation:spin 1.2s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}"
    return "".join(f'<g class="sp">{spiral(x)}</g>' for x in xs), css


def question(colour, x=154, y=62):
    text = (f'<text class="q" x="{x}" y="{y}" font-family="Georgia,serif" font-size="40" font-weight="800" '
            f'fill="{colour}" stroke="{INK}" stroke-width="3" paint-order="stroke">?</text>')
    return text, ".q{animation:qb 1.2s ease-in-out infinite alternate}@keyframes qb{to{transform:translateY(-6px)}}"


def check(pack):
    problems = []
    manifest = json.loads((pack / "companion.json").read_text(encoding="utf-8"))
    problems += [f"companion.json: missing '{key}'" for key in ("name", "role") if not manifest.get(key)]
    if not (pack / "persona.md").is_file():
        problems.append("persona.md is missing")
    wanted = ["idle", "working", "waiting", "error", *manifest.get("poses", {})]
    present = sorted(p.stem for p in (pack / "poses").glob("*.svg"))
    problems += [f"poses/{p}.svg is missing" for p in wanted if p not in present]
    problems += [f"poses/{p}.svg is not a pose of this pack" for p in present if p not in wanted]
    for name in present:
        text = (pack / "poses" / f"{name}.svg").read_text(encoding="utf-8")
        if len(text) >= 131072 or re.search(r"<script|\b(?:href|src)\s*=|@import|url\((?!#)", text, re.I):
            problems.append(f"poses/{name}.svg: too long, or a script or external reference")
        try:
            root = ET.fromstring(text)
        except ET.ParseError as e:
            problems.append(f"poses/{name}.svg: not well-formed XML ({e})")
            continue
        if root.tag != f"{NS}svg" or root.get("viewBox") != "0 0 200 200" or root.find(f"{NS}title") is None:
            problems.append(f'poses/{name}.svg: needs an svg root, viewBox "0 0 200 200" and a <title>')
    return problems, wanted


def build(pack, draw):
    (pack / "poses").mkdir(exist_ok=True)
    for name, pose in draw.items():
        (pack / "poses" / f"{name}.svg").write_text(pose(), encoding="utf-8")
    problems, names = check(pack)
    if problems:
        print("Pack check failed:\n  " + "\n  ".join(problems), file=sys.stderr)
        return 1
    figs = "".join(
        f'<figure><img width="200" height="200" alt="{n}" src="data:image/svg+xml;base64,'
        f'{base64.b64encode((pack / "poses" / f"{n}.svg").read_bytes()).decode()}"><figcaption>{n}</figcaption></figure>'
        for n in names)
    (pack / "preview.html").write_text(
        f'<!doctype html><meta charset="utf-8"><title>{pack.name}</title><style>body{{margin:0;font:14px system-ui}}'
        "section{display:flex;flex-wrap:wrap;gap:8px;padding:8px;background:#f6f4ef}figure{margin:0;width:200px;text-align:center}"
        f'.d{{background:#1e1e1e;color:#ddd}}</style><section>{figs}</section><section class="d">{figs}</section>\n', encoding="utf-8")
    print(f"ok: {len(names)} poses, preview at {pack / 'preview.html'}")
    return 0

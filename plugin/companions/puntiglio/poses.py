#!/usr/bin/env python3
"""Puntiglio: draws every pose from one base hedgehog, checks the pack, writes preview.html.

Run: python3 plugin/companions/puntiglio/poses.py
"""
import base64
import json
import math
import re
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

PACK = Path(__file__).resolve().parent
POSES = PACK / "poses"
NS = "{http://www.w3.org/2000/svg}"

# Palette: six colours, nothing else.
SPINE, SKIN, INK, GOLD, CORAL, WHITE = "#8a5c36", "#f3dfbb", "#2b1d14", "#e3a82b", "#e2574c", "#ffffff"


def star(cx, cy, n, a0, a1, outer, inner):
    """Zigzag polygon: n points between angles a0..a1 (degrees), radii (rx, ry)."""
    pts = []
    for i in range(2 * n + 1):
        a = math.radians(a0 + (a1 - a0) * i / (2 * n))
        rx, ry = outer if i % 2 else inner
        pts.append(f"{cx + rx * math.cos(a):.1f},{cy + ry * math.sin(a):.1f}")
    return " ".join(pts)


def spiral(cx, cy, turns=2.5, r=8):
    steps = int(turns * 24)
    pts = []
    for i in range(steps + 1):
        a = 2 * math.pi * turns * i / steps
        d = r * i / steps
        pts.append(f"{cx + d * math.cos(a):.1f},{cy + d * math.sin(a):.1f}")
    return "M" + " L".join(pts)


# ---- named parts of the base character -------------------------------------
TIPS = star(100, 112, 19, 150, 390, (74, 70), (56, 54))   # cream spine tips
SPIKES = star(100, 112, 19, 150, 390, (66, 62), (54, 52))  # brown spines


def line(d, w=4.5, colour=INK, extra=""):
    return f'<path d="{d}" fill="none" stroke="{colour}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"{extra}/>'


def dot(x, y, r):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{INK}"/><circle cx="{x - 2}" cy="{y - 2.5}" r="{r * .3:.1f}" fill="{WHITE}"/>'


def paw(x, y, rot=0):
    return f'<ellipse cx="{x}" cy="{y}" rx="8" ry="11" fill="{SPINE}" transform="rotate({rot} {x} {y})"/>'


def chain(d):
    dots = ' stroke-dasharray="0.1 5"'
    return line(d, 5, INK, dots) + line(d, 3, GOLD, dots)


def monocle(cx, cy, chain_d, r=13, cls=""):
    return (f'<g class="mono {cls}">{chain(chain_d)}'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="none" stroke="{INK}" stroke-width="7.5"/>'
            f'<circle cx="{cx}" cy="{cy}" r="{r}" fill="{WHITE}" fill-opacity=".3" stroke="{GOLD}" stroke-width="4.5"/>'
            f'<g class="glint">{line(f"M{cx - 8},{cy - 3} q2,-6 8,-7", 2.5, WHITE)}</g></g>')


EYES = dot(82, 106, 6.5) + dot(118, 106, 7.5)  # right eye magnified by the monocle
BROWS = line("M73,94 q9,-7 18,-2") + line("M109,89 q9,-2 18,3")
MOUTH = line("M93,135 q8,3 15,-2", 3)
ARMS = paw(70, 150, 20) + paw(130, 150, -20)
MONOCLE = monocle(118, 106, "M129,114 Q142,134 113,149")

BASE_CSS = ".b{transform-origin:100px 178px}.spikes{transform-origin:100px 112px}"


def hedgehog(title, *, css="", eyes=EYES, brows=BROWS, mouth=MOUTH, arms=ARMS, mono=MONOCLE, back="", front=""):
    """The one character. A pose fills the slots; it never redraws the rest."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Puntiglio, {title}</title><style>{BASE_CSS}{css}</style>
<ellipse class="shadow" cx="100" cy="179" rx="46" ry="5" fill="{INK}" opacity=".15"/>{back}<g class="b">
<g class="spikes"><polygon points="{TIPS}" fill="{SKIN}"/><polygon points="{SPIKES}" fill="{SPINE}"/></g>
<ellipse class="body" cx="100" cy="118" rx="58" ry="58" fill="{SPINE}"/>
<g class="feet"><ellipse class="fl" cx="84" cy="172" rx="12" ry="6" fill="{SKIN}"/><ellipse class="fr" cx="116" cy="172" rx="12" ry="6" fill="{SKIN}"/></g>
<g class="ears"><circle cx="72" cy="80" r="10" fill="{SKIN}"/><circle cx="72" cy="80" r="5" fill="{CORAL}" opacity=".45"/><circle cx="128" cy="80" r="10" fill="{SKIN}"/><circle cx="128" cy="80" r="5" fill="{CORAL}" opacity=".45"/></g>
<ellipse class="belly" cx="100" cy="120" rx="42" ry="46" fill="{SKIN}"/>
<circle cx="70" cy="126" r="7" fill="{CORAL}" opacity=".35"/><circle cx="130" cy="126" r="7" fill="{CORAL}" opacity=".35"/>
<g class="eyes">{eyes}</g><g class="brows">{brows}</g>
<ellipse class="nose" cx="100" cy="122" rx="7" ry="5.5" fill="{INK}"/><circle cx="98" cy="120.5" r="1.8" fill="{WHITE}"/>
<g class="mouth">{mouth}</g>
<g class="bowtie"><path d="M100,152 L86,144 L86,160 Z M100,152 L114,144 L114,160 Z" fill="{CORAL}"/><circle cx="100" cy="152" r="4.5" fill="{CORAL}" stroke="{INK}" stroke-opacity=".35" stroke-width="2"/></g>
<g class="arms">{arms}</g>{mono}</g>{front}</svg>
'''


# ---- poses --------------------------------------------------------------------
BLINK = (".eyes{transform-box:fill-box;transform-origin:center;animation:bl 4.5s infinite}"
         "@keyframes bl{0%,91%,97%,100%{transform:none}94%{transform:scaleY(.1)}}")
GLINT = ".glint{animation:gl 3.5s infinite}@keyframes gl{0%,70%,100%{opacity:.35}78%{opacity:1}}"


def pose_idle():
    css = (".b{animation:br 3.2s ease-in-out infinite}@keyframes br{50%{transform:scale(1.015,1.03)}}"
           + BLINK + GLINT)
    return hedgehog("in attesa di qualcosa da giudicare", css=css)


def pose_working():
    paper = (f'<g transform="rotate(-4 100 154)"><rect x="60" y="132" width="80" height="42" rx="3" fill="{WHITE}" stroke="{INK}" stroke-width="2.5"/>'
             + "".join(line(f"M68,{y} H110", 3, INK, ' opacity=".35"') for y in (143, 153, 163))
             + "".join(f'<g class="t t{i}">{line(f"M116,{y} l4,4 l8,-9", 3.5, CORAL)}</g>' for i, y in enumerate((143, 153, 163), 1))
             + "</g>")
    pen = (f'<g class="pen"><g transform="translate(120 146)">'
           f'<polygon points="0,0 2,-11 11,-7" fill="{INK}"/><polygon points="2,-11 11,-7 30,-34 21,-40" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
           f'<polygon points="21,-40 30,-34 33,-38 25,-44" fill="{CORAL}" stroke="{INK}" stroke-width="2"/>'
           f'<ellipse cx="17" cy="-20" rx="7" ry="9" fill="{SPINE}" transform="rotate(35 17 -20)"/></g></g>')
    arms = paper + paw(62, 160, 10) + pen
    css = (".b{animation:bob .7s ease-in-out infinite alternate}@keyframes bob{to{transform:translateY(1.2px)}}"
           ".eyes{animation:sc 1.4s ease-in-out infinite alternate}@keyframes sc{from{transform:translateX(-3px)}to{transform:translateX(3px)}}"
           ".pen{animation:pen 3s ease-in-out infinite}"
           "@keyframes pen{0%,30%{transform:translate(0,0)}8%{transform:translate(3px,-5px)}"
           "33%,63%{transform:translate(0,10px)}41%{transform:translate(3px,5px)}"
           "66%,96%{transform:translate(0,20px)}74%{transform:translate(3px,15px)}100%{transform:translate(0,0)}}"
           ".t{opacity:0}.t1{animation:t1 3s infinite}.t2{animation:t2 3s infinite}.t3{animation:t3 3s infinite}"
           "@keyframes t1{0%,10%{opacity:0}14%,96%{opacity:1}100%{opacity:0}}"
           "@keyframes t2{0%,43%{opacity:0}47%,96%{opacity:1}100%{opacity:0}}"
           "@keyframes t3{0%,76%{opacity:0}80%,96%{opacity:1}100%{opacity:0}}")
    return hedgehog("al lavoro sul codice", css=css,
                    eyes=dot(82, 111, 6.5) + dot(118, 111, 7.5),
                    brows=line("M73,97 q9,-3 18,1") + line("M109,93 q9,-3 18,1"),
                    mouth=line("M95,136 q5,-2 10,0", 3), arms=arms)


def pose_waiting():
    q = (f'<text class="q" x="152" y="64" font-family="Georgia,serif" font-size="40" font-weight="800" '
         f'fill="{GOLD}" stroke="{INK}" stroke-width="3" paint-order="stroke">?</text>')
    css = (BLINK + GLINT
           + ".fr{transform-origin:106px 174px;animation:tap .45s ease-in-out infinite alternate}@keyframes tap{to{transform:rotate(-14deg)}}"
           ".q{animation:qb 1.2s ease-in-out infinite alternate}@keyframes qb{to{transform:translateY(-6px)}}"
           ".brows path:first-child{animation:br 2.4s ease-in-out infinite}@keyframes br{0%,60%,100%{transform:none}70%,85%{transform:translateY(-3px)}}")
    return hedgehog("aspetta una tua risposta", css=css,
                    brows=line("M71,89 q10,-10 21,-3") + line("M109,89 q9,-2 18,3"),
                    mouth=line("M94,136 q6,-3 12,0", 3), front=q)


def pose_error():
    stars = "".join(
        f'<g><polygon points="{star(0, 0, 5, -90, 270, (7, 7), (3, 3))}" fill="{GOLD}" stroke="{INK}" stroke-width="1.5"/>'
        f'<animateMotion dur="2.4s" begin="{-0.8 * i}s" repeatCount="indefinite" path="M128,46 A28,10 0 1,1 72,46 A28,10 0 1,1 128,46"/></g>'
        for i in range(3))
    mono = monocle(118, 168, "M113,150 Q117,156 118,159", r=9, cls="swing")
    css = (".b{animation:wob 1.4s ease-in-out infinite alternate}@keyframes wob{from{transform:rotate(-4deg)}to{transform:rotate(4deg)}}"
           ".sp{transform-box:fill-box;transform-origin:center;animation:spin 1.2s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}"
           ".swing{transform-origin:113px 150px;animation:sw 1s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(22deg)}to{transform:rotate(-22deg)}}")
    eyes = "".join(f'<g class="sp">{line(spiral(x, 106), 3)}</g>' for x in (82, 118))
    return hedgehog("un attrezzo ha fallito", css=css, eyes=eyes,
                    brows=line("M72,95 l18,-6") + line("M110,89 l18,6"),
                    mouth=line("M88,137 q6,-5 12,0 q6,5 12,0", 3), mono=mono, front=stars)


def pose_scandalo():
    def wide(x):
        return f'<circle cx="{x}" cy="106" r="10" fill="{WHITE}" stroke="{INK}" stroke-width="3"/><circle cx="{x}" cy="106" r="3.8" fill="{INK}"/>'
    bang = (f'font-family="Georgia,serif" font-size="44" font-weight="900" fill="{CORAL}" stroke="{INK}" '
            f'stroke-width="3" paint-order="stroke"')
    front = f'<text class="x x1" x="22" y="74" {bang}>!</text><text class="x x2" x="164" y="132" {bang}>!</text>'
    mono = monocle(148, 62, "M113,149 Q156,122 148,75", r=12, cls="pop")
    css = (".b{animation:jolt .5s ease-out infinite alternate}@keyframes jolt{from{transform:translateY(0)}to{transform:translateY(-3px)}}"
           ".spikes{animation:bri .5s ease-out infinite alternate}@keyframes bri{to{transform:scale(1.07)}}"
           ".pop{transform-origin:113px 149px;animation:pop .5s ease-out infinite alternate}@keyframes pop{to{transform:rotate(5deg)}}"
           ".x{transform-box:fill-box;transform-origin:center bottom;animation:x .5s ease-out infinite alternate}"
           ".x2{animation-delay:-.25s}@keyframes x{from{transform:scale(.8) rotate(-6deg)}to{transform:scale(1.1) rotate(6deg)}}")
    return hedgehog("ha trovato un difetto", css=css, eyes=wide(82) + wide(118),
                    brows=line("M69,88 q11,-9 23,-4") + line("M108,84 q12,-5 23,4"),
                    mouth=f'<ellipse cx="100" cy="140" rx="6" ry="8" fill="{INK}"/><ellipse cx="100" cy="144" rx="3.5" ry="2.5" fill="{CORAL}"/>',
                    arms=paw(60, 124, -30) + paw(140, 126, 30), mono=mono, front=front)


def pose_bollino():
    seal = (f'<g class="seal"><g transform="translate(152 122)">'
            f'<polygon points="-8,14 -14,38 -6,33 0,40 2,14" fill="{CORAL}"/><polygon points="8,14 14,38 6,33 0,40 -2,14" fill="{CORAL}"/>'
            f'<polygon points="{star(0, 0, 14, 0, 360, (20, 20), (17, 17))}" fill="{GOLD}" stroke="{INK}" stroke-width="2"/>'
            f'<circle r="12" fill="none" stroke="{INK}" stroke-width="1.5" opacity=".5"/>'
            f'{line("M-6,0 l4,5 l9,-10", 3.5)}'
            f'<ellipse cx="-14" cy="18" rx="8" ry="10" fill="{SPINE}" transform="rotate(-30 -14 18)"/></g></g>')
    spark = f'<path d="M0,-8 Q1,-1 8,0 Q1,1 0,8 Q-1,1 -8,0 Q-1,-1 0,-8 Z" fill="{GOLD}" stroke="{INK}" stroke-width="1"/>'
    front = (f'<g transform="translate(180 90)"><g class="sk">{spark}</g></g>'
             f'<g transform="translate(126 70)"><g class="sk sk2">{spark}</g></g>')
    css = (".b{animation:br 3s ease-in-out infinite}@keyframes br{50%{transform:scale(1.01,1.02)}}"
           + GLINT +
           ".seal{transform-box:fill-box;transform-origin:center;animation:st 2s ease-in-out infinite}"
           "@keyframes st{0%,60%,100%{transform:none}70%{transform:scale(1.12) rotate(-8deg)}80%{transform:scale(.97)}}"
           ".sk{animation:tw 1.6s ease-in-out infinite}.sk2{animation-delay:-.8s}"
           "@keyframes tw{0%,100%{transform:scale(.4);opacity:.3}50%{transform:scale(1);opacity:1}}")
    return hedgehog("approva: niente da correggere", css=css,
                    eyes=line("M76,108 q6,-7 12,0", 3.5) + line("M112,108 q6,-7 12,0", 3.5),
                    brows=line("M73,93 q9,-5 18,-1") + line("M109,90 q9,-4 18,0"),
                    mouth=line("M91,133 q9,8 18,0", 3.5), arms=paw(70, 150, 20) + seal, front=front)


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "scandalo": pose_scandalo, "bollino": pose_bollino}


# ---- check + preview ------------------------------------------------------------
def check():
    problems = []
    try:
        manifest = json.loads((PACK / "companion.json").read_text(encoding="utf-8"))
    except (OSError, ValueError) as e:
        return [f"companion.json: {e}"], []
    for key in ("name", "role"):
        if not isinstance(manifest.get(key), str) or not manifest[key].strip():
            problems.append(f"companion.json: missing '{key}'")
    if not (PACK / "persona.md").is_file():
        problems.append("persona.md is missing")
    wanted = ["idle", "working", "waiting", "error", *manifest.get("poses", {})]
    present = sorted(p.stem for p in POSES.glob("*.svg"))
    problems += [f"poses/{p}.svg is missing" for p in wanted if p not in present]
    problems += [f"poses/{p}.svg is not a state pose nor listed in companion.json" for p in present if p not in wanted]
    for name in present:
        text = (POSES / f"{name}.svg").read_text(encoding="utf-8")
        where = f"poses/{name}.svg"
        if len(text) >= 131072:
            problems.append(f"{where}: {len(text)} characters, limit 131072")
        if re.search(r"<script|\b(?:href|src)\s*=|@import|url\((?!#)", text, re.I):
            problems.append(f"{where}: script or external reference")
        try:
            root = ET.fromstring(text)
        except ET.ParseError as e:
            problems.append(f"{where}: not well-formed XML ({e})")
            continue
        if root.tag != f"{NS}svg":
            problems.append(f"{where}: root is not an svg element in the SVG namespace")
        if root.get("viewBox") != "0 0 200 200":
            problems.append(f'{where}: viewBox is not "0 0 200 200"')
        if root.find(f"{NS}title") is None:
            problems.append(f"{where}: no <title>")
    return problems, [p for p in wanted if p in present]


def preview(names):
    def figs():
        return "".join(
            f'<figure><img width="200" height="200" alt="{n}" src="data:image/svg+xml;base64,'
            f'{base64.b64encode((POSES / f"{n}.svg").read_bytes()).decode()}"><figcaption>{n}</figcaption></figure>'
            for n in names)
    (PACK / "preview.html").write_text(
        '<!doctype html><meta charset="utf-8"><title>Puntiglio</title><style>body{margin:0;font:14px system-ui}'
        "section{display:flex;flex-wrap:wrap;gap:8px;padding:8px;background:#f6f4ef}figure{margin:0;width:200px;text-align:center}"
        ".d{background:#1e1e1e;color:#ddd}</style>\n"
        f"<section>{figs()}</section>\n<section class=\"d\">{figs()}</section>\n", encoding="utf-8")


def main():
    POSES.mkdir(exist_ok=True)
    for name, draw in DRAW.items():
        (POSES / f"{name}.svg").write_text(draw(), encoding="utf-8")
    problems, names = check()
    if problems:
        print("Pack check failed:\n  " + "\n  ".join(problems), file=sys.stderr)
        return 1
    preview(names)
    print(f"ok: {len(names)} poses, preview at {PACK / 'preview.html'}")
    return 0


if __name__ == "__main__":
    sys.exit(main())

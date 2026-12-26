#!/usr/bin/env python3
"""Scratch: draws every pose from one base cat, checks the pack, writes preview.html.

Run: python3 plugin/companions/scratch/poses.py
"""
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parent
sys.path.insert(0, str(PACK.parent))
from kit import INK, WHITE, build, dizzy, line, question  # noqa: E402

# With INK and WHITE, the six colours of the character: change these to recolour it.
FUR, DARK, HOODIE, LIME = "#959db0", "#5d6579", "#e8603c", "#bfe04a"


def shape(d, fill, w=3):
    return f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'


def mirror(part):
    return f'<g transform="matrix(-1 0 0 1 200 0)">{part}</g>'


# Body, from the back to the front.
TAIL_D = "M134,166 C166,172 180,154 171,138 C165,127 168,119 177,117"
TAIL = (f'<g class="tail">{line(TAIL_D, 17)}{line(TAIL_D, 11.5, FUR)}'
        f'<path d="{TAIL_D}" fill="none" stroke="{DARK}" stroke-width="11.5" stroke-dasharray="6 11" stroke-dashoffset="-8"/></g>')
FEET = "".join(f'<ellipse cx="{x}" cy="173" rx="15" ry="7.5" fill="{FUR}" stroke="{INK}" stroke-width="3"/>' + line(f"M{x - 4},174 v4 M{x + 4},174 v4", 2) for x in (82, 118))
BODY = shape("M70,124 C60,130 57,146 58,160 Q58,171 68,171 H132 Q142,171 142,160 C143,146 140,130 130,124 Z", HOODIE) + line("M61,164 Q100,168 139,164", 2.2)
POCKET = shape("M80,162 L85,146 H115 L120,162 Q100,165 80,162 Z", HOODIE, 2.5)
HOOD = (shape("M60,122 C54,132 66,144 86,143 Q100,150 114,143 C134,144 146,132 140,122 Z", HOODIE)
        + shape("M74,124 Q82,138 100,141 Q118,138 126,124 Z", DARK, 2.5) + line("M92,144 v11 M108,144 v9", 3, WHITE))
# At rest the arms end in the pocket.
REST = shape("M71,126 C54,128 46,144 50,156 C53,165 66,166 84,160 L88,149 C80,149 75,144 74,136 Z", HOODIE)
ARMS = REST + mirror(REST)


def sleeve(d):
    """An arm out of the pocket. It starts under the hood, at 68,130 or 132,130, as thick as the ones at rest."""
    return line(d, 24) + line(d, 18, HOODIE)


def paw(x, y, rot=0):
    return (f'<g transform="translate({x} {y}) rotate({rot})"><ellipse rx="11" ry="10" fill="{FUR}" stroke="{INK}" stroke-width="3"/>'
            f'{line("M-3.5,3 v5 M3.5,3 v5", 2)}</g>')


# Head.
HEAD = shape("M100,55 C130,55 147,72 148,94 C148,117 128,132 100,132 C72,132 52,117 52,94 C53,72 70,55 100,55 Z", FUR)
CHEEKS = line("M62,109 l10,-1 M65,117 l9,-3 M138,109 l-10,-1 M135,117 l-9,-3", 3.6, DARK)
MUZZLE = "".join(f'<ellipse cx="{x}" cy="117" rx="14" ry="10.5" fill="{WHITE}"/>' for x in (89.5, 110.5))
NOSE = f'<path d="M93,106 Q100,103 107,106 Q105,113 100,114 Q95,113 93,106 Z" fill="{INK}"/>'
MOUTH = line("M100,112 v5 M100,117 q-7,7 -14,1 M100,117 q7,7 15,-1", 3.2)


def eye(x, lid=88, dx=0, dy=0):
    """A cat's eye under a heavy lid: the lower the lid, the more deadpan."""
    return (f'<ellipse cx="{x}" cy="93" rx="11.5" ry="12" fill="{LIME}" stroke="{INK}" stroke-width="3"/><ellipse cx="{x + dx}" cy="{95 + dy}" rx="4.8" ry="8" fill="{INK}"/>'
            f'<circle cx="{x + dx - 2.5}" cy="{92.5 + dy}" r="2.2" fill="{WHITE}"/>'
            f'<path d="M{x - 14},{lid} Q{x - 12},78 {x},78 Q{x + 12},78 {x + 14},{lid} Z" fill="{FUR}"/>{line(f"M{x - 13},{lid} H{x + 13}", 3.6)}')


EYES = eye(80) + eye(120)


def cuff_ribs():
    out = ""
    for i in range(1, 12):
        x = 50 + 100 * i / 12
        top = 59.5 + 9 * ((x - 100) / 50) ** 2
        out += f"M{x:.1f},{top + 3:.1f} L{100 + (x - 100) * .98:.1f},{top + 11.5:.1f} "
    return line(out, 2)


# A knit beanie with its cuff turned up.
BEANIE = (shape("M53,74 C47,46 72,31 100,31 C128,31 153,46 147,74 Q100,56 53,74 Z", HOODIE) + line("M100,37 V52 M94,38 V51 M106,38 V51", 2)
          + shape("M49,72 Q48,68 53,66 Q100,51 147,66 Q152,68 151,72 L149,81 Q148,85 143,84 Q100,71 57,84 Q52,85 51,81 Z", HOODIE) + cuff_ribs())


def ear(notch, lean=0):
    """An ear through a hole of the beanie: the dark hole, the ear, the near edge over its foot. The notch is an old street fight."""
    side = "L0,-31 L1,-25 L6,-26 Q13,-14 12,1" if notch else "Q11,-20 12,1"
    return (f'<g transform="translate(73 50.5) rotate(-22) scale(.9)"><ellipse rx="17.5" ry="7.5" fill="{INK}"/><g transform="rotate({lean})"><g class="ear">'
            + shape(f"M-12,1 Q-14,-20 -11,-37 Q-9,-42 -5,-38 {side} Q0,6 -12,1 Z", FUR)
            + f'<path d="M-6.5,-3 Q-8.5,-17 -7,-27 Q3,-15 6,-3 Z" fill="{HOODIE}"/></g></g>'
            f'<path d="M-17.5,0 A17.5,8.5 0 0 0 17.5,0 Q0,9 -17.5,0 Z" fill="{INK}"/></g>')


EARS = ear(True) + mirror(ear(False))
CUP = (f'<rect x="45" y="78" width="13" height="34" rx="6.5" fill="{DARK}" stroke="{INK}" stroke-width="3"/>'
       f'<path d="M46,81 C32,81 32,109 46,109 Z" fill="{LIME}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>')


def phones(left=CUP, right=CUP, d="M46,88 C44,7 156,7 154,88"):
    return line(d, 12) + line(d, 6, LIME) + left + mirror(right)


def record(r):
    grooves = "".join(f'<circle r="{r * k:.1f}" fill="none" stroke="{DARK}" stroke-width="1.8"/>' for k in (.82, .64))
    shine = "".join(f'<path d="M0,0 L{r * .9:.1f},{-r * .28:.1f} A{r * .94:.1f},{r * .94:.1f} 0 0 1 {r * .9:.1f},{r * .28:.1f} Z" fill="{FUR}" opacity=".45" transform="rotate({a})"/>' for a in (-50, 130))
    return (f'<g class="rec"><circle r="{r}" fill="{INK}" stroke="{FUR}" stroke-width="2.5"/>{grooves}{shine}'
            f'<circle r="{r * .36:.1f}" fill="{HOODIE}"/><circle cx="{r * .2:.1f}" r="{r * .08:.1f}" fill="{LIME}"/><circle r="{r * .07:.1f}" fill="{WHITE}"/></g>')


def cat(title, *, css="", eyes=EYES, mouth=MOUTH, arms=ARMS, mid="", hat=BEANIE, ears=EARS, worn=None, over="", front=""):
    """The one character. A pose fills the slots; it never redraws or rescales the rest.
    `mid` lies between the body and the arms, `over` on the body but under the head."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Scratch, {title}</title><style>.b{{transform-origin:100px 178px}}.h{{transform-origin:100px 130px}}.tail{{transform-origin:138px 166px}}.ear{{transform-origin:0 0}}{css}</style>
<ellipse class="shadow" cx="100" cy="180" rx="50" ry="5" fill="{INK}" opacity=".15"/><g class="b">{TAIL}{FEET}{BODY}{POCKET}
{mid}<g class="arms">{arms}</g>{HOOD}{over}
<g class="h">{HEAD}{CHEEKS}{MUZZLE}<g class="eyes">{eyes}</g><g class="mouth">{mouth}</g>{NOSE}
{hat}{phones() if worn is None else worn}{ears}</g>{front}</g></svg>
'''


BREATHE = ".b{animation:br 3.4s ease-in-out infinite}@keyframes br{50%{transform:scale(1.01,1.02)}}"
SLOW_BLINK = (".eyes{transform-box:fill-box;transform-origin:50% 60%;animation:bl 6s ease-in-out infinite}"
              "@keyframes bl{0%,72%,92%,100%{transform:none}79%,85%{transform:scaleY(.08)}}")
SWAY = ".tail{animation:sw 2.8s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-6deg)}to{transform:rotate(6deg)}}"
NOD = ".h{animation:nod .5s ease-in-out infinite alternate}@keyframes nod{from{transform:rotate(-1.5deg)}to{transform:translateY(4px) rotate(2deg)}}"


def pose_idle():
    twitch = ".ear{animation:tw 7s ease-in-out infinite}@keyframes tw{0%,88%,96%,100%{transform:none}92%{transform:rotate(-7deg)}}"
    return cat("listening first", css=BREATHE + SLOW_BLINK + SWAY + twitch)


def pose_working():
    deck = (f'<rect x="30" y="160" width="140" height="22" rx="6" fill="{DARK}" stroke="{INK}" stroke-width="3"/><rect x="38" y="171" width="16" height="4" rx="2" fill="{HOODIE}"/>'
            f'<g transform="translate(92 160) scale(1 .34)">{record(44)}</g>{line("M157,168 V153 L133,158", 4, WHITE)}')
    css = NOD + SWAY + (".rec{animation:spin 1.8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}"
                        ".hand{animation:hd 1s ease-in-out infinite alternate}@keyframes hd{to{transform:translate(5px,1px)}}")
    return cat("on the decks", css=css, eyes=eye(80, 92, -1, 2) + eye(120, 92, -1, 2), mid=deck,
               arms=f'<g class="hand">{sleeve("M68,130 Q48,142 60,152")}{paw(68, 158, -40)}</g>{sleeve("M132,130 Q154,140 152,156")}{paw(151, 167)}')


def pose_waiting():
    q, q_css = question(LIME, 6, 58)
    lifted = f'<g transform="translate(-13 -3) rotate(14 50 95)">{CUP}</g>'
    css = SLOW_BLINK + SWAY + q_css + ".h{animation:tl 3.6s ease-in-out infinite}@keyframes tl{0%,100%{transform:rotate(-2deg)}50%{transform:rotate(2deg)}}"
    return cat("one ear for you", css=css, eyes=eye(80, 83) + eye(120, 83),
               arms=REST + sleeve("M132,130 Q164,142 169,118"), worn=phones(right=lifted, d="M46,88 C44,2 162,2 167,84"),
               front=paw(168, 110, 180) + q)


def pose_error():
    eyes, spin = dizzy((80, 120), 94)
    loops = "M39,106 C24,126 50,134 96,137 C150,139 160,145 142,150 C110,156 56,136 44,146 C36,158 90,154 118,154 C158,154 158,164 136,166 C96,170 54,152 36,164 C26,172 16,166 18,152"
    cable = line(loops, 8) + line(loops, 4, LIME)
    plug = f'<g class="plug"><rect x="12.5" y="135" width="11" height="17" rx="3" fill="{DARK}" stroke="{INK}" stroke-width="3"/>{line("M18,133 v-9", 4.5, FUR)}</g>'
    css = (".b{animation:wob 1.4s ease-in-out infinite alternate}@keyframes wob{from{transform:rotate(-3.5deg)}to{transform:rotate(3.5deg)}}" + spin
           + ".plug{transform-origin:18px 153px;animation:pl .7s ease-in-out infinite alternate}@keyframes pl{from{transform:rotate(-12deg)}to{transform:rotate(12deg)}}")
    return cat("caught in the cable", css=css, eyes=eyes, mouth=line("M86,119 q7,-7 14,0 q7,7 14,0", 3.5),
               ears=ear(True, -22) + mirror(ear(False, -6)), front=cable + plug)


def pose_scratch():
    marks = "".join(f'<path class="mo m{i}" d="{d}" fill="none" stroke="{LIME}" stroke-width="5" stroke-linecap="round"/>'
                    for i, d in enumerate(("M182,132 q8,15 3,32", "M190,122 q10,26 4,52", "M98,184 q9,9 23,11")))
    grin = (f'<path d="M80,115 Q100,121 121,113 Q119,130 101,130 Q84,130 80,115 Z" fill="{INK}"/>'
            f'<path d="M86,117.4 l7.5,1.4 l-3.5,6 Z M115,115.6 l-7.5,2 l4.5,5.6 Z" fill="{WHITE}"/>')
    happy = line("M69,98 q11,-14 22,0", 5) + line("M109,98 q11,-14 22,0", 5)
    css = SWAY + NOD + (".rec{animation:sc .36s cubic-bezier(.4,0,.6,1) infinite alternate}@keyframes sc{from{transform:rotate(-20deg)}to{transform:rotate(24deg)}}"
                        ".hand{transform-origin:132px 134px;animation:hs .36s cubic-bezier(.4,0,.6,1) infinite alternate}@keyframes hs{from{transform:rotate(9deg)}to{transform:rotate(-7deg)}}"
                        ".mo{animation:mo .36s linear infinite alternate}.m1{animation-delay:.18s}@keyframes mo{from{opacity:.15}to{opacity:1}}")
    return cat("that one landed", css=css, eyes=happy, mouth=grin, mid=f'<g transform="translate(138 160)">{record(33)}</g>',
               arms=sleeve("M68,130 Q38,146 30,128") + paw(27, 121, 170) + f'<g class="hand">{sleeve("M132,130 Q152,132 150,142")}{paw(149, 150)}</g>', front=marks)


def pose_ears_down():
    lit = [LIME, LIME, LIME, HOODIE, HOODIE]
    cells = "".join(f'<rect{chr(32) + "class=" + chr(34) + "clip" + chr(34) if c == HOODIE else ""} x="{x}" y="{166 - 13.5 * i}" width="10" height="9" rx="2" fill="{c}"/>'
                    for x in (165, 179) for i, c in enumerate(lit))
    meter = f'<rect x="159" y="105" width="36" height="76" rx="6" fill="{INK}" stroke="{FUR}" stroke-width="2.5"/>{cells}<g class="clip">{line("M187,70 v14 M187,95 v0", 7, HOODIE)}</g>'
    wince = line("M70,87 L89,95 L70,102", 5) + line("M130,87 L111,95 L130,102", 5)
    pulled = f'<g transform="translate(-10 0) rotate(-8 50 95)">{CUP}</g>'
    css = (".clip{animation:cl .5s steps(1) infinite}@keyframes cl{50%{opacity:.25}}"
           ".h{animation:sh .16s linear infinite alternate}@keyframes sh{from{transform:translateX(-.8px)}to{transform:translateX(.8px)}}"
           ".ear{animation:ed 1.2s ease-in-out infinite alternate}@keyframes ed{to{transform:rotate(-7deg)}}")
    return cat("that is clipping", css=css, eyes=wince, mouth=line("M84,121 l6,-4 l6,4 l6,-4 l6,4 l6,-4", 3.5),
               hat=f'<g transform="translate(0 6)">{BEANIE}</g>', ears=f'<g transform="translate(0 6)">{ear(True, -48)}{mirror(ear(False, -48))}</g>',
               worn=phones(left=pulled, d="M36,88 C38,15 158,15 154,88"),
               arms=sleeve("M68,130 Q36,146 32,124") + mirror(REST), front=paw(33, 113, 180) + meter)


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "scratch": pose_scratch, "ears-down": pose_ears_down}

if __name__ == "__main__":
    sys.exit(build(PACK, DRAW))

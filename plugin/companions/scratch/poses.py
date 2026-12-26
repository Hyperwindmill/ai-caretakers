#!/usr/bin/env python3
"""Scratch: draws every pose from one base cat, checks the pack, writes preview.html.

Run: python3 plugin/companions/scratch/poses.py
"""
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parent
sys.path.insert(0, str(PACK.parent))
from kit import BREATHE, INK, WHITE, WOBBLE, build, dizzy, line, question  # noqa: E402

# With INK and WHITE, the six colours of the character: change these to recolour it.
FUR, DARK, HOODIE, LIME = "#959db0", "#5d6579", "#e8603c", "#bfe04a"


def eye(x, y=94, look=0):
    return (f'<ellipse cx="{x}" cy="{y}" rx="11" ry="11.5" fill="{LIME}" stroke="{INK}" stroke-width="3"/>'
            f'<ellipse cx="{x + look}" cy="{y + 1}" rx="4.6" ry="8" fill="{INK}"/><circle cx="{x + look - 2}" cy="{y - 1.5}" r="2" fill="{WHITE}"/>')


def lid(x, y=94, drop=0):
    """The upper lid: the deadpan is all here."""
    return (f'<path d="M{x - 13},{y - 1 + drop} Q{x - 12},{y - 14} {x},{y - 14} Q{x + 12},{y - 14} {x + 13},{y - 1 + drop} Z" fill="{FUR}"/>'
            + line(f"M{x - 12},{y - 1 + drop} H{x + 12}", 3.5))


EYES = eye(80) + eye(120) + lid(80, drop=-3) + lid(120, drop=-3)
MOUTH = line("M100,113 v4 M100,117 q-7,7 -14,1 M100,117 q7,7 15,-1", 3.2)
GRIN = (f'<path d="M82,114 Q100,120 119,112 Q117,130 101,130 Q86,130 82,114 Z" fill="{INK}"/>'
        f'<path d="M87,116 l7,1.4 l-3,6 Z M113,114.6 l-7,2 l4,5.6 Z" fill="{WHITE}"/>')
SMILE_EYES = line("M69,99 q11,-14 22,0", 5) + line("M109,99 q11,-14 22,0", 5)

# The notch is an old street fight. The left ear comes out past the cap, so it is drawn over it.
EAR = (f'<g class="ear"><path d="M55,80 Q48,58 46,36 Q46,30 52,33 L62,40 L63,47 L69,45 Q82,54 90,68 Q70,70 55,80 Z" fill="{FUR}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'<path d="M61,69 Q57,58 55,47 Q67,54 75,64 Q67,65 61,69 Z" fill="{HOODIE}"/></g>')
FLAT_EARS = (f'<g class="ear"><path d="M62,76 L20,84 Q15,87 20,90 L31,92 L34,98 L40,95 L60,106 Z" fill="{FUR}"/><path d="M54,83 L33,88 L54,97 Z" fill="{HOODIE}"/></g>'
             f'<g class="ear2"><path d="M138,76 L180,84 Q185,87 180,90 L140,106 Z" fill="{FUR}"/><path d="M146,83 L167,88 L146,97 Z" fill="{HOODIE}"/></g>')

# A snapback worn sideways: it wraps the whole head, and the bill goes to the viewer's right.
CAP = (f'<g class="cap"><path d="M53,82 C50,48 70,31 100,31 C130,31 149,48 146,74 Q100,66 53,82 Z" fill="{LIME}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/>'
       f'{line("M100,31 Q84,46 82,73 M100,31 Q124,44 125,73", 2.2)}<ellipse cx="100" cy="31" rx="6" ry="3" fill="{HOODIE}" stroke="{INK}" stroke-width="2.5"/>'
       f'<path d="M110,75 C122,60 146,57 160,60 L187,65 Q195,68 192,74 Q189,79 180,78 C158,72 134,73 114,80 Q106,81 110,75 Z" fill="{HOODIE}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/></g>')


def cup(x, y, rot=0):
    """One cup of the headphones, its outside towards the viewer."""
    return (f'<g transform="translate({x} {y}) rotate({rot})"><ellipse rx="13" ry="16" fill="{DARK}" stroke="{INK}" stroke-width="3"/>'
            f'<ellipse rx="6.5" ry="9" fill="{LIME}" stroke="{INK}" stroke-width="2"/></g>')


def band(d):
    return line(d, 9) + line(d, 4, DARK)


PHONES = f'<g class="phones">{band("M64,140 Q66,154 100,156 Q134,154 136,140")}{cup(62, 138, 14)}{cup(138, 138, -14)}</g>'


def arm(d, x, y, rot=0):
    """A sleeve along d, and the paw at its end."""
    toes = line("M-3,3 v5 M3,3 v5", 2)
    return (line(d, 20) + line(d, 14.5, HOODIE)
            + f'<g transform="translate({x} {y}) rotate({rot})"><ellipse rx="10" ry="9.5" fill="{FUR}" stroke="{INK}" stroke-width="2.5"/>{toes}</g>')


LEFT, RIGHT = arm("M66,146 Q58,158 68,164", 76, 166, -60), arm("M134,146 Q142,158 132,164", 124, 166, 60)
TAIL_D = "M136,168 C168,172 180,152 170,136 C164,126 168,118 176,116"
TAIL = f'<g class="tail">{line(TAIL_D, 12, FUR)}<path d="{TAIL_D}" fill="none" stroke="{DARK}" stroke-width="12" stroke-dasharray="6 11" stroke-dashoffset="-6"/></g>'


def record(r, cls="rec"):
    grooves = "".join(f'<circle r="{r * k:.1f}" fill="none" stroke="{DARK}" stroke-width="1.8"/>' for k in (.82, .64))
    shine = "".join(f'<path d="M0,0 L{r * .9:.1f},{-r * .28:.1f} A{r * .94:.1f},{r * .94:.1f} 0 0 1 {r * .9:.1f},{r * .28:.1f} Z" fill="{FUR}" opacity=".45" transform="rotate({a})"/>' for a in (-50, 130))
    return (f'<g class="{cls}"><circle r="{r}" fill="{INK}" stroke="{FUR}" stroke-width="2.5"/>{grooves}{shine}'
            f'<circle r="{r * .36:.1f}" fill="{HOODIE}"/><circle cx="{r * .2:.1f}" r="{r * .08:.1f}" fill="{LIME}"/><circle r="{r * .07:.1f}" fill="{WHITE}"/></g>')


def cat(title, *, css="", eyes=EYES, brows="", mouth=MOUTH, ears=EAR, under="", cap=CAP, phones=PHONES, over="", arms=LEFT + RIGHT, back="", front=""):
    """The one character. A pose fills the slots; it never redraws the rest. `over` goes on top of the head."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Scratch, {title}</title><style>.b{{transform-origin:100px 178px}}.h{{transform-origin:100px 128px}}.tail{{transform-origin:138px 168px}}.ear{{transform-origin:68px 70px}}.ear2{{transform-origin:140px 84px}}.cap{{transform-origin:106px 68px}}{css}</style>
<ellipse class="shadow" cx="100" cy="179" rx="46" ry="5" fill="{INK}" opacity=".15"/>{back}<g class="b">{TAIL}
<ellipse cx="82" cy="173" rx="15" ry="7" fill="{FUR}"/><ellipse cx="118" cy="173" rx="15" ry="7" fill="{FUR}"/>
<path d="M100,122 C130,122 142,138 142,162 Q142,172 132,172 H68 Q58,172 58,162 C58,138 70,122 100,122 Z" fill="{HOODIE}" stroke="{INK}" stroke-width="2.5"/>
<path d="M50,134 Q54,116 100,116 Q146,116 150,134 Q146,149 100,149 Q54,149 50,134 Z" fill="{HOODIE}" stroke="{INK}" stroke-width="3"/>
{line("M80,172 L84,158 H116 L120,172", 2.5)}{line("M90,148 v13 M110,148 v10", 3, WHITE)}
{phones}<g class="h">{under}
<path d="M100,54 C132,54 148,72 148,94 C148,118 128,132 100,132 C72,132 52,118 52,94 C52,72 68,54 100,54 Z" fill="{FUR}"/>
{line("M54,100 l12,1 M57,110 l11,-2 M146,100 l-12,1 M143,110 l-11,-2", 4, DARK)}
<ellipse cx="89" cy="117" rx="14" ry="10.5" fill="{WHITE}"/><ellipse cx="111" cy="117" rx="14" ry="10.5" fill="{WHITE}"/>
<g class="eyes">{eyes}</g><g class="brows">{brows}</g><g class="mouth">{mouth}</g>
<path d="M93,106 Q100,103 107,106 Q105,113 100,114 Q95,113 93,106 Z" fill="{INK}"/>{cap}{ears}{over}</g>
<g class="arms">{arms}</g></g>{front}</svg>
'''


SLOW_BLINK = (".eyes{transform-box:fill-box;transform-origin:50% 60%;animation:bl 6s ease-in-out infinite}"
              "@keyframes bl{0%,72%,92%,100%{transform:none}79%,85%{transform:scaleY(.08)}}")
SWAY = ".tail{animation:sw 2.8s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}"
NOD = ".h{animation:nod .5s ease-in-out infinite alternate}@keyframes nod{from{transform:rotate(-1.5deg)}to{transform:translateY(5px) rotate(2.5deg)}}"


def pose_idle():
    return cat("listening first", css=BREATHE + SLOW_BLINK + SWAY)


def pose_working():
    deck = (f'<rect x="34" y="160" width="132" height="22" rx="6" fill="{DARK}" stroke="{INK}" stroke-width="3"/>'
            f'<circle cx="150" cy="172" r="4" fill="{LIME}"/><rect x="42" y="170" width="16" height="4" rx="2" fill="{HOODIE}"/>'
            f'<g transform="translate(96 160) scale(1 .36)">{record(46)}</g>{line("M156,160 V150 L134,157", 4, WHITE)}')
    eyes = eye(80, look=-2) + eye(120, look=-2) + lid(80, drop=2) + lid(120, drop=2)
    css = NOD + SWAY + (".rec{animation:spin 1.8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}"
                        ".hand{animation:hd 1s ease-in-out infinite alternate}@keyframes hd{to{transform:translate(6px,1px)}}")
    return cat("on the decks", css=css, eyes=eyes, arms="",
               front=deck + f'<g class="hand">{arm("M62,142 Q52,148 60,153", 70, 156, -50)}</g>' + arm("M138,142 Q150,150 150,160", 150, 164))


def pose_waiting():
    q, q_css = question(LIME, 14, 60)
    phones = band("M50,96 C40,14 150,2 160,76") + cup(50, 98) + f'<g class="lift">{cup(161, 88, 24)}</g>'
    css = SLOW_BLINK + SWAY + q_css + (".h{animation:tl 3.6s ease-in-out infinite}@keyframes tl{0%,100%{transform:rotate(-3deg)}50%{transform:rotate(3deg)}}")
    return cat("one ear for you", css=css, eyes=eye(80) + eye(120),
               phones="", over=phones + arm("M140,146 Q170,138 170,112", 168, 104, 10), arms=LEFT, front=q)


def pose_error():
    eyes, spin = dizzy((80, 120), 95)
    loops = "M30,138 C46,126 156,136 160,146 C164,158 44,142 42,154 C40,168 158,150 160,162 C160,176 70,174 52,168"
    plug = (f'<g class="plug">{line("M30,138 C12,146 12,112 22,102", 7)}{line("M30,138 C12,146 12,112 22,102", 3.5, LIME)}'
            f'<rect x="17" y="84" width="11" height="17" rx="3" fill="{DARK}" stroke="{INK}" stroke-width="2.5"/>{line("M22.5,83 v-10", 4, FUR)}</g>')
    cable = line(loops, 7.5) + line(loops, 4, LIME)
    cap = f'<g transform="translate(5 -5) rotate(9 100 68)">{CAP}</g>'
    css = WOBBLE + spin + ".plug{transform-origin:30px 138px;animation:pl .7s ease-in-out infinite alternate}@keyframes pl{from{transform:rotate(-8deg)}to{transform:rotate(8deg)}}"
    return cat("caught in the cable", css=css, eyes=eyes, brows=line("M69,85 l17,-5") + line("M114,80 l17,5"), cap=cap,
               mouth=line("M86,119 q7,-7 14,0 q7,7 14,0", 3.5), arms=LEFT + RIGHT + cable + plug)


def pose_scratch():
    lines = "".join(f'<path class="mo m{i}" d="{d}" fill="none" stroke="{LIME}" stroke-width="5" stroke-linecap="round"/>'
                    for i, d in enumerate(("M180,128 q9,16 4,34", "M189,118 q12,26 5,54", "M100,178 q8,11 22,14")))
    css = SWAY + NOD + (".rec{animation:sc .36s cubic-bezier(.4,0,.6,1) infinite alternate}@keyframes sc{from{transform:rotate(-20deg)}to{transform:rotate(24deg)}}"
                        ".hand{transform-origin:122px 141px;animation:hs .36s cubic-bezier(.4,0,.6,1) infinite alternate}@keyframes hs{from{transform:rotate(-9deg)}to{transform:rotate(11deg)}}"
                        ".mo{animation:mo .36s linear infinite alternate}.m1{animation-delay:.18s}@keyframes mo{from{opacity:.15}to{opacity:1}}")
    return cat("that one landed", css=css, eyes=SMILE_EYES, mouth=GRIN,
               arms=arm("M66,144 Q42,140 40,122", 40, 113, 180),
               front=f'<g transform="translate(140 154)">{record(35)}</g><g class="hand">{arm("M122,141 Q130,124 143,132", 149, 138, -40)}</g>' + lines)


def pose_ears_down():
    lit = [LIME, LIME, LIME, HOODIE, HOODIE]
    cells = "".join(f'<rect{" class=" + chr(34) + "clip" + chr(34) if c == HOODIE else ""} x="{x}" y="{166 - 13 * i}" width="11" height="9" rx="2" fill="{c}"/>'
                    for x in (163, 178) for i, c in enumerate(lit))
    meter = f'<rect x="157" y="106" width="38" height="75" rx="6" fill="{INK}" stroke="{FUR}" stroke-width="2.5"/>{cells}'
    bang = f'<g class="clip">{line("M187,36 v13 M187,62 v0", 7, HOODIE)}</g>'
    wince = line("M71,88 L88,96 L71,103", 4.5) + line("M129,88 L112,96 L129,103", 4.5)
    cap = f'<g transform="translate(0 7)">{CAP}</g>'
    css = (".clip{animation:cl .5s steps(1) infinite}@keyframes cl{50%{opacity:.25}}"
           ".h{animation:sh .16s linear infinite alternate}@keyframes sh{from{transform:translateX(-1px)}to{transform:translateX(1px)}}"
           ".ear{animation:e1 1.2s ease-in-out infinite alternate}@keyframes e1{to{transform:rotate(-7deg)}}.ear2{animation:e2 1.2s ease-in-out infinite alternate}@keyframes e2{to{transform:rotate(7deg)}}")
    return cat("that is clipping", css=css, eyes=wince, ears="", under=FLAT_EARS, cap=cap,
               mouth=line("M84,121 l6,-4 l6,4 l6,-4 l6,4 l6,-4", 3.5), arms=arm("M64,146 Q34,136 52,100", 62, 84, 200) + RIGHT, front=meter + bang)


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "scratch": pose_scratch, "ears-down": pose_ears_down}

if __name__ == "__main__":
    sys.exit(build(PACK, DRAW))

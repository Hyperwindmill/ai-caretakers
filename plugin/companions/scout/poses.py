#!/usr/bin/env python3
"""Scout: draws every pose from one base hound, checks the pack, writes preview.html.

Run: python3 plugin/companions/scout/poses.py
"""
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parent
sys.path.insert(0, str(PACK.parent))
from kit import BLINK, BREATHE, INK, WHITE, WOBBLE, build, dizzy, dot, line, question  # noqa: E402

FUR, EAR, CREAM, TEAL = "#d79a5b", "#8a5230", "#f7e6c8", "#2fa39a"
TONGUE = "#e2574c"


def lid(x):
    """The sleepy upper lid of a hound."""
    return f'<path d="M{x - 10},91 Q{x},82 {x + 10},91 L{x + 10},94 Q{x},89 {x - 10},94 Z" fill="{EAR}"/>'


EYES = dot(82, 98, 7.5) + dot(118, 98, 7.5) + lid(82) + lid(118)
BROWS = line("M71,82 q9,-6 17,1") + line("M112,83 q8,-7 17,-1")
MOUTH = line("M100,128 v8 M100,136 q-9,9 -18,2 M100,136 q9,9 18,2", 3.5)


def paw(x, y, rot=0):
    return f'<ellipse cx="{x}" cy="{y}" rx="9" ry="12" fill="{EAR}" transform="rotate({rot} {x} {y})"/>'


ARMS = paw(70, 158, 12) + paw(130, 158, -12)
EARS = (f'<path class="ear el" d="M66,64 C40,60 28,92 34,124 C37,140 56,138 60,122 C62,104 66,92 74,76 Z" fill="{EAR}"/>'
        f'<path class="ear er" d="M134,64 C160,60 172,92 166,124 C163,140 144,138 140,122 C138,104 134,92 126,76 Z" fill="{EAR}"/>')


def glass(x, y, r=17, inside=""):
    """A magnifying glass, held by the paw at the end of its handle."""
    return (f'<g transform="translate({x} {y})">{line(f"M{r * .7:.0f},{r * .7:.0f} l17,17", 10)}{line(f"M{r * .7 + 2:.0f},{r * .7 + 2:.0f} l15,15", 5, TEAL)}'
            f'<circle r="{r}" fill="{WHITE}" fill-opacity=".55" stroke="{INK}" stroke-width="8"/>{inside}<circle r="{r}" fill="none" stroke="{TEAL}" stroke-width="4"/></g>'
            + paw(x + r * .7 + 14, y + r * .7 + 15, -40))


def bug(s=1.0):
    legs = "".join(line(f"M0,{y} h{side * 11} l{side * 3},{dy}", 2) for y, dy in ((-3, -4), (2, 0), (7, 4)) for side in (-1, 1))
    return (f'<g transform="scale({s})"><g class="bug">{legs}<ellipse cx="0" cy="2" rx="7.5" ry="10" fill="{TEAL}" stroke="{INK}" stroke-width="2"/>'
            f'{line("M0,-7 V11", 1.8)}<circle cx="0" cy="-9" r="4.5" fill="{INK}"/>{line("M-2,-12 l-4,-5 M2,-12 l4,-5", 1.8)}</g></g>')


def print_mark(x, y, cls, rot=0):
    toes = "".join(f'<circle cx="{dx}" cy="{dy}" r="2.4"/>' for dx, dy in ((-6, -4), (-2, -8), (3, -8), (7, -4)))
    return f'<g transform="translate({x} {y}) rotate({rot})"><g class="pr {cls}" fill="{TEAL}"><ellipse rx="5.5" ry="4.5"/>{toes}</g></g>'


def hound(title, *, css="", eyes=EYES, brows=BROWS, mouth=MOUTH, arms=ARMS, back="", front="", head=""):
    """The one character. A pose fills the slots; it never redraws the rest. `head` is the turn of the head."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Scout, {title}</title><style>.b{{transform-origin:100px 178px}}.h{{transform-origin:100px 140px}}.el{{transform-origin:66px 70px}}.er{{transform-origin:134px 70px}}.tail{{transform-origin:138px 164px}}{css}</style>
<ellipse class="shadow" cx="100" cy="179" rx="46" ry="5" fill="{INK}" opacity=".15"/>{back}<g class="b">
<path class="tail" d="M134,166 C160,166 172,150 168,132" fill="none" stroke="{FUR}" stroke-width="11" stroke-linecap="round"/>
<path d="M100,112 C134,112 144,146 142,166 Q141,177 128,177 H72 Q59,177 58,166 C56,146 66,112 100,112 Z" fill="{FUR}"/>
<ellipse cx="100" cy="160" rx="24" ry="17" fill="{CREAM}"/><ellipse cx="80" cy="173" rx="14" ry="6.5" fill="{CREAM}"/><ellipse cx="120" cy="173" rx="14" ry="6.5" fill="{CREAM}"/>
<g{head}><g class="h"><path d="M70,138 Q100,152 130,138 L130,147 Q100,161 70,147 Z" fill="{TEAL}"/><circle cx="100" cy="157" r="6" fill="{CREAM}" stroke="{INK}" stroke-width="2"/>
<path d="M100,46 C132,46 142,70 142,98 C142,130 126,146 100,146 C74,146 58,130 58,98 C58,70 68,46 100,46 Z" fill="{FUR}"/>
<path d="M100,46 C108,58 107,76 106,96 H94 C93,76 92,58 100,46 Z" fill="{CREAM}"/>
<ellipse cx="86" cy="126" rx="21" ry="16" fill="{CREAM}"/><ellipse cx="114" cy="126" rx="21" ry="16" fill="{CREAM}"/>
<g class="eyes">{eyes}</g><g class="brows">{brows}</g><g class="mouth">{mouth}</g>
<g class="nose"><ellipse cx="100" cy="118" rx="13" ry="9.5" fill="{INK}"/><ellipse cx="96" cy="115" rx="3.5" ry="2.2" fill="{WHITE}"/></g>{EARS}</g></g>
<g class="arms">{arms}</g></g>{front}</svg>
'''


SNIFF = ".nose{transform-origin:100px 118px;animation:sn .5s ease-in-out infinite alternate}@keyframes sn{to{transform:scale(1.1,.9)}}"
WAG = ".tail{animation:wag .35s ease-in-out infinite alternate}@keyframes wag{from{transform:rotate(-10deg)}to{transform:rotate(12deg)}}"


def pose_idle():
    css = (BREATHE + BLINK + ".tail{animation:wg 2.4s ease-in-out infinite alternate}@keyframes wg{from{transform:rotate(-5deg)}to{transform:rotate(8deg)}}"
           ".er{animation:tw 5s ease-in-out infinite}@keyframes tw{0%,80%,100%{transform:none}86%{transform:rotate(-9deg)}92%{transform:rotate(3deg)}}")
    return hound("nose in the air", css=css)


def pose_working():
    css = (SNIFF + ".glass{animation:look 2.6s ease-in-out infinite alternate}@keyframes look{from{transform:translate(-34px,4px)}to{transform:translate(20px,0)}}"
           ".eyes{animation:follow 2.6s ease-in-out infinite alternate}@keyframes follow{from{transform:translate(-4px,2px)}to{transform:translate(3px,2px)}}"
           ".h{animation:nod 1.3s ease-in-out infinite alternate}@keyframes nod{to{transform:translateY(3px)}}")
    return hound("following the traces", css=css, brows=line("M71,85 q9,-3 17,3") + line("M112,88 q8,-6 17,-3"),
                 arms=paw(66, 158, 12) + f'<g class="glass">{glass(100, 150)}</g>')


def pose_waiting():
    q, q_css = question(TEAL, 164, 52)
    css = BLINK + q_css + WAG.replace(".35s", ".6s") + ".h{animation:tl 3.6s ease-in-out infinite}@keyframes tl{0%,100%{transform:rotate(-7deg)}50%{transform:rotate(7deg)}}"
    big = dot(82, 98, 9) + dot(118, 98, 9)
    return hound("waiting for your word", css=css, eyes=big, brows=line("M70,84 q8,-9 18,-5") + line("M112,79 q10,-4 18,5"), front=q)


def pose_error():
    eyes, spin = dizzy((82, 118), 98)
    flies = "".join(
        f'<g>{bug(.62)}<animateMotion dur="3s" begin="{-1.5 * i}s" repeatCount="indefinite" path="M142,32 A42,11 0 1,1 58,32 A42,11 0 1,1 142,32"/></g>' for i in range(2))
    css = WOBBLE + spin + ".el{transform:rotate(12deg)}.er{transform:rotate(-12deg)}"
    return hound("lost the scent", css=css, eyes=eyes, brows=line("M70,86 l17,-6") + line("M113,80 l17,6"),
                 mouth=line("M88,140 q6,-6 12,0 q6,6 12,0", 3.5), front=flies)


def pose_trail():
    prints = print_mark(46, 189, "p1", 80) + print_mark(18, 178, "p2", 50) + print_mark(14, 152, "p3", 10)
    css = (SNIFF + WAG + ".pr{animation:pr 2.4s ease-in-out infinite}.p2{animation-delay:.3s}.p3{animation-delay:.6s}"
           "@keyframes pr{0%,100%{opacity:.25}25%,60%{opacity:1}}"
           ".h{animation:sf .5s ease-in-out infinite alternate}@keyframes sf{to{transform:translate(-3px,3px)}}")
    return hound("on the trail", css=css, eyes=dot(78, 100, 7.5) + dot(114, 100, 7.5) + lid(80) + lid(116),
                 brows=line("M70,84 q9,-2 17,4") + line("M111,86 q8,-7 17,-4"),
                 head=' transform="translate(-10 12) rotate(-9 100 140)"', arms=paw(52, 164, 40) + paw(130, 158, -12), front=prints)


def pose_gotcha():
    css = (WAG + ".b{animation:hop .8s cubic-bezier(.3,0,.4,1) infinite}@keyframes hop{0%,100%{transform:none}45%{transform:translateY(-7px)}}"
           ".bug{animation:wr .18s linear infinite alternate}@keyframes wr{from{transform:rotate(-7deg)}to{transform:rotate(7deg)}}"
           ".el{animation:fl .8s ease-in-out infinite}@keyframes fl{45%{transform:rotate(14deg)}}.er{animation:fr .8s ease-in-out infinite}@keyframes fr{45%{transform:rotate(-14deg)}}")
    tongue = f'<path d="M92,139 q8,6 16,0 v8 a8,8 0 0 1 -16,0 Z" fill="{TONGUE}" stroke="{INK}" stroke-width="2.5"/>'
    return hound("got it", css=css, eyes=line("M74,100 q8,-10 16,0", 4.5) + line("M110,100 q8,-10 16,0", 4.5),
                 mouth=MOUTH + tongue, brows=line("M71,84 q9,-6 17,0") + line("M112,84 q8,-6 17,0"),
                 arms=paw(70, 158, 12) + glass(150, 132, 22, bug(1.1)))


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "trail": pose_trail, "gotcha": pose_gotcha}

if __name__ == "__main__":
    sys.exit(build(PACK, DRAW))

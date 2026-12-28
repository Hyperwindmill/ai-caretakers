#!/usr/bin/env python3
"""Chip: draws every pose from one base beaver, checks the pack, writes preview.html.

Run: python3 plugin/companions/chip/poses.py
"""
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parent
sys.path.insert(0, str(PACK.parent))
from kit import BLINK, BREATHE, INK, WHITE, WOBBLE, build, dizzy, dot, line, question, star  # noqa: E402

FUR, DARK, CREAM, HAT = "#a86a3d", "#6f4326", "#f0d9b5", "#f5b82e"
LEAF = "#5f9e57"  # the one tree of the timber pose

EYES = dot(80, 98, 7) + dot(120, 98, 7)
BROWS = line("M72,86 q8,-5 15,-1") + line("M113,85 q8,-4 15,1")
TEETH = (f'<rect x="91" y="130" width="9" height="14" rx="2.5" fill="{WHITE}" stroke="{INK}" stroke-width="2"/>'
         f'<rect x="100" y="130" width="9" height="14" rx="2.5" fill="{WHITE}" stroke="{INK}" stroke-width="2"/>')
MOUTH = TEETH + line("M84,127 q8,6 16,2 q8,4 16,-2", 3)
HELMET = (f'<g class="hat"><path d="M60,72 Q62,34 100,34 Q138,34 140,72 Z" fill="{HAT}" stroke="{INK}" stroke-width="3"/>'
          f'<path d="M90,36 Q100,28 110,36 L108,70 H92 Z" fill="{HAT}" stroke="{INK}" stroke-width="2.5"/>'
          f'<rect x="50" y="68" width="100" height="9" rx="4.5" fill="{HAT}" stroke="{INK}" stroke-width="3"/></g>')


def paw(x, y, rot=0):
    return f'<ellipse cx="{x}" cy="{y}" rx="9" ry="12" fill="{DARK}" transform="rotate({rot} {x} {y})"/>'


ARMS = paw(62, 146, 25) + paw(138, 146, -25)


def log(x, y, w=60, h=18, rot=0, cls=""):
    """A log seen from the side, its cut end on the right."""
    return (f'<g transform="translate({x} {y}) rotate({rot})"><g class="{cls}"><rect x="{-w / 2}" y="{-h / 2}" width="{w}" height="{h}" rx="{h / 2}" fill="{DARK}" stroke="{INK}" stroke-width="2.5"/>'
            f'{line(f"M{-w / 2 + 12},-2 h{w * .3:.0f} M{-w / 2 + 20},4 h{w * .22:.0f}", 2, FUR)}'
            f'<ellipse cx="{w / 2 - 6}" cy="0" rx="6" ry="{h / 2}" fill="{CREAM}" stroke="{INK}" stroke-width="2.5"/><ellipse cx="{w / 2 - 6}" cy="0" rx="2.4" ry="{h / 5:.1f}" fill="none" stroke="{DARK}" stroke-width="1.8"/></g></g>')


# The root of the tail stays inside the body, and the tail turns around it: no pose or swing can detach it.
TAIL = (f'<g class="tail"><g transform="translate(130 162) rotate(45)"><path d="M-8,0 C-9,-9 -17,-20 -17,-40 C-17,-58 -9,-67 0,-67 C9,-67 17,-58 17,-40 C17,-20 9,-9 8,0 Q0,8 -8,0 Z" fill="{DARK}"/>'
        + line("M-13,-27 L8,-10 M-15,-42 L13,-21 M-12,-55 L15,-35 M13,-27 L-8,-10 M15,-42 L-13,-21 M12,-55 L-15,-35", 2, FUR) + "</g></g>")


def beaver(title, *, css="", eyes=EYES, brows=BROWS, mouth=MOUTH, arms=ARMS, hat=HELMET, back="", front=""):
    """The one character. A pose fills the slots; it never redraws the rest."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Chip, {title}</title><style>.b{{transform-origin:100px 178px}}.tail{{transform-origin:130px 162px}}.hat{{transform-origin:100px 72px}}{css}</style>
<ellipse class="shadow" cx="100" cy="179" rx="48" ry="5" fill="{INK}" opacity=".15"/>{back}<g class="b">{TAIL}
<circle cx="58" cy="82" r="11" fill="{FUR}"/><circle cx="58" cy="82" r="5" fill="{DARK}"/><circle cx="142" cy="82" r="11" fill="{FUR}"/><circle cx="142" cy="82" r="5" fill="{DARK}"/>
<path d="M100,52 C140,52 146,84 148,112 C152,150 138,176 100,176 C62,176 48,150 52,112 C54,84 60,52 100,52 Z" fill="{FUR}"/>
<ellipse cx="82" cy="173" rx="15" ry="6.5" fill="{DARK}"/><ellipse cx="118" cy="173" rx="15" ry="6.5" fill="{DARK}"/>
<ellipse cx="100" cy="150" rx="29" ry="22" fill="{CREAM}"/>
<ellipse cx="85" cy="122" rx="19" ry="14" fill="{CREAM}"/><ellipse cx="115" cy="122" rx="19" ry="14" fill="{CREAM}"/>
<g class="eyes">{eyes}</g><g class="brows">{brows}</g><g class="mouth">{mouth}</g>
<ellipse cx="100" cy="112" rx="10" ry="7" fill="{INK}"/><circle cx="97" cy="110" r="2.2" fill="{WHITE}"/>
{hat}<g class="arms">{arms}</g></g>{front}</svg>
'''


SLAP = ".tail{animation:slap 4s ease-in-out infinite}@keyframes slap{0%,70%,100%{transform:none}78%{transform:rotate(-12deg)}84%{transform:rotate(5deg)}}"


def pose_idle():
    return beaver("ready for the next log", css=BREATHE + BLINK + SLAP)


def pose_working():
    mallet = (f'<g class="mallet"><path d="M146,152 L160,116" stroke="{INK}" stroke-width="9" stroke-linecap="round"/><path d="M146,152 L160,116" stroke="{CREAM}" stroke-width="5" stroke-linecap="round"/>'
              f'<rect x="142" y="96" width="38" height="22" rx="5" fill="{HAT}" stroke="{INK}" stroke-width="3" transform="rotate(21 161 107)"/>{paw(146, 150, -30)}</g>')
    chips = "".join(f'<path class="c c{i}" d="M{x},158 l8,-3 l-2,8 Z" fill="{CREAM}" stroke="{INK}" stroke-width="1.5"/>' for i, x in enumerate((96, 112, 124)))
    css = (".mallet{transform-origin:146px 152px;animation:hit .6s cubic-bezier(.5,0,.9,.6) infinite alternate}@keyframes hit{from{transform:rotate(12deg)}to{transform:rotate(-50deg)}}"
           ".b{animation:bob .6s ease-in infinite alternate}@keyframes bob{to{transform:translateY(1.5px)}}"
           ".c{opacity:0;animation:fly 1.2s ease-out .55s infinite}.c1{animation-name:fly1}.c2{animation-name:fly2}"
           "@keyframes fly{0%{opacity:1}60%,100%{opacity:0;transform:translate(-26px,-30px)}}"
           "@keyframes fly1{0%{opacity:1}60%,100%{opacity:0;transform:translate(-4px,-38px)}}"
           "@keyframes fly2{0%{opacity:1}60%,100%{opacity:0;transform:translate(14px,-26px)}}")
    return beaver("building", css=css, eyes=dot(82, 101, 7) + dot(122, 101, 7),
                  brows=line("M72,89 q9,-3 16,2") + line("M112,91 q8,-5 16,-2"),
                  arms=paw(66, 150, 10) + mallet, front=log(96, 170, 96, 22) + chips)


def pose_waiting():
    q, q_css = question(HAT, 158, 56)
    roll = f'<g transform="rotate(-10 100 156)"><rect x="66" y="149" width="68" height="15" rx="4" fill="{WHITE}" stroke="{INK}" stroke-width="2.5"/>{line("M78,149 v15", 2)}{line("M122,149 v15", 2)}</g>'
    css = BLINK + q_css + ".tail{animation:tap .5s ease-in-out infinite alternate}@keyframes tap{to{transform:rotate(-10deg)}}"
    return beaver("waiting for your word", css=css, brows=line("M71,83 q9,-8 17,-2") + line("M113,85 q8,-4 15,1"),
                  arms=roll + paw(68, 158, 20) + paw(132, 148, -20), front=q)


def pose_error():
    eyes, spin = dizzy((80, 120), 98)
    hat = f'<g transform="translate(14 -6) rotate(17 100 72)">{HELMET}</g>'
    stars = "".join(
        f'<g><polygon points="{star(0, 0, 5, 7, 3)}" fill="{HAT}" stroke="{INK}" stroke-width="1.5"/>'
        f'<animateMotion dur="2.4s" begin="{-0.8 * i}s" repeatCount="indefinite" path="M136,28 A36,9 0 1,1 64,28 A36,9 0 1,1 136,28"/></g>' for i in range(3))
    return beaver("a log fell on its head", css=WOBBLE + spin, eyes=eyes, hat=hat,
                  brows=line("M70,86 l16,-5") + line("M114,81 l16,5"),
                  mouth=TEETH + line("M84,130 q6,-5 12,0 q6,5 12,0 q5,-4 8,0", 3), front=log(38, 170, 52, 18, -8) + stars)


def pose_built():
    dam = log(56, 170, 84, 19) + log(142, 170, 84, 19) + log(100, 153, 84, 19)
    flag = f'<g class="flag">{line("M168,158 V112", 4)}<path d="M168,112 L192,120 L168,130 Z" fill="{HAT}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/></g>'
    css = (".b{animation:hop .8s cubic-bezier(.3,0,.4,1) infinite}@keyframes hop{0%,100%{transform:none}45%{transform:translateY(-8px)}}"
           ".arms{animation:cheer .4s ease-in-out infinite alternate}@keyframes cheer{to{transform:translateY(-5px)}}"
           ".flag{transform-origin:168px 158px;animation:fl .9s ease-in-out infinite alternate}@keyframes fl{from{transform:rotate(-4deg)}to{transform:rotate(6deg)}}")
    return beaver("it holds water", css=css, eyes=line("M73,100 q7,-9 14,0", 4) + line("M113,100 q7,-9 14,0", 4),
                  brows=line("M72,84 q8,-6 15,-2") + line("M113,82 q8,-4 15,2"),
                  arms=paw(44, 116, -35) + paw(156, 116, 35), front=dam + flag)


def pose_timber():
    tree = (f'<g class="tree"><rect x="23" y="70" width="17" height="92" fill="{DARK}" stroke="{INK}" stroke-width="2.5"/>'
            f'<path d="M31,14 L58,58 H46 L62,88 H1 L17,58 H5 Z" fill="{LEAF}" stroke="{INK}" stroke-width="3" stroke-linejoin="round"/></g>')
    stump = f'<path d="M18,162 L24,156 L31,162 L38,156 L45,162 V178 H18 Z" fill="{DARK}" stroke="{INK}" stroke-width="2.5" stroke-linejoin="round"/>'
    css = (BLINK + ".tree{transform-origin:24px 162px;animation:fall 3s cubic-bezier(.6,0,.9,.5) infinite}"
           "@keyframes fall{0%,20%{transform:none;opacity:1}28%{transform:rotate(3deg)}36%{transform:rotate(-3deg)}72%{transform:rotate(-80deg);opacity:1}82%,100%{transform:rotate(-80deg);opacity:0}}"
           ".call{animation:ca 1s ease-in-out infinite alternate}@keyframes ca{to{transform:translateY(-3px)}}")
    call = "".join(f'<path class="call" d="{d}" fill="none" stroke="{HAT}" stroke-width="5" stroke-linecap="round"/>' for d in ("M160,96 l14,-6", "M162,108 h16", "M160,120 l14,6"))
    return beaver("timber!", css=css, brows=line("M71,82 q9,-6 16,0") + line("M113,82 q8,-6 16,0"),
                  mouth=f'<ellipse cx="100" cy="138" rx="10" ry="10" fill="{INK}"/><rect x="93" y="128" width="7" height="8" fill="{WHITE}"/><rect x="100" y="128" width="7" height="8" fill="{WHITE}"/>',
                  arms=paw(74, 138, 60) + paw(126, 138, -60), back=tree, front=stump + call)


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "built": pose_built, "timber": pose_timber}

if __name__ == "__main__":
    sys.exit(build(PACK, DRAW))

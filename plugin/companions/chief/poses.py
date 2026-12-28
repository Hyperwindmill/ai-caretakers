#!/usr/bin/env python3
"""Chief: draws every pose from one base tiger, checks the pack, writes preview.html.

Run: python3 plugin/companions/chief/poses.py
"""
import sys
from pathlib import Path

PACK = Path(__file__).resolve().parent
sys.path.insert(0, str(PACK.parent))
from kit import INK, WHITE, build, dizzy, line, question  # noqa: E402

# With INK and WHITE, the six colours of the character: change these to recolour it.
FUR, CREAM, SUIT, TIE = "#f29a3f", "#fff0d6", "#46618f", "#35b08a"


def shape(d, fill, w=3):
    return f'<path d="{d}" fill="{fill}" stroke="{INK}" stroke-width="{w}" stroke-linejoin="round" stroke-linecap="round"/>'
def solid(d, fill=INK):
    return f'<path d="{d}" fill="{fill}"/>'
def mirror(part):
    return f'<g transform="matrix(-1 0 0 1 200 0)">{part}</g>'
def pins(d):
    return f'<path d="{d}" fill="none" stroke="{WHITE}" stroke-width="1.3" stroke-linecap="round" opacity=".45"/>'

# Tail
T = "M122,150 C150,160 164,146 158,126 C153,110 158,98 169,97"
TAIL = (f'<g class="tail">{line(T, 14)}{line(T, 8.8, FUR)}'
        f'<path d="{T}" fill="none" stroke="{INK}" stroke-width="8.8" stroke-dasharray="4 9.5" stroke-dashoffset="-11"/></g>')
# Legs and feet
LEG = (shape("M79,134 L80,172 H98.5 L100,146 L100,134 Z", SUIT) + pins("M86,142 L86.5,167 M93,144 L92.5,167")
       + shape("M76,178 Q74,168 86,168 Q99,168 99,178 Z", FUR) + line("M83,173.5 v3 M89.5,173.5 v3", 2))
LEGS = LEG + mirror(LEG)
# Jacket: broad shoulders, narrow waist
JACKET = shape("M100,88 L82,90 Q67,92 64,101 L74,130 Q74,142 70,153 Q84,159 97,156 L100,150 L103,156 Q116,159 130,153 Q126,142 126,130 L136,101 Q133,92 118,90 Z", SUIT)
JPINS = pins("M78,102 L82,130 Q82,143 79,153 M122,102 L118,130 Q118,143 121,153 M88,128 Q89,144 88,155 M112,128 Q111,144 112,155")
SHIRT = shape("M85,88 L100,131 L115,88 Z", WHITE, 2.6)
TIE_ = shape("M96,103 L93.5,122 L100,131 L106.5,122 L104,103 Z", TIE, 2.4) + shape("M94,95 H106 L103.5,104 H96.5 Z", TIE, 2.4)
LAPEL = shape("M84,88 L74,101 L81,106 L78,110 L100,133 L89,104 Z", SUIT, 2.6)
LAPELS = LAPEL + mirror(LAPEL) + line("M100,133 V150", 2.4) + f'<circle cx="104.5" cy="139" r="2" fill="{INK}"/>'
# Left arm: hand in the pocket. Right arm: folder against the side.
ARM_L = shape("M70,94 C59,97 53,112 51,125 Q51,130 55,133 L73,146 L80,137 L67,125 L76,107 Z", SUIT) + shape("M69,143 L78,133.5 L82.5,137.5 L73.5,147.5 Z", WHITE, 2.4) + line("M73.5,149.5 L87,138", 3.6) + pins("M66,102 Q59,113 58,126")
FOLDER = (f'<g transform="rotate(10 139 130)"><rect x="127" y="104" width="25" height="12" rx="2" fill="{WHITE}" stroke="{INK}" stroke-width="2.6"/>'
          f'<rect x="124" y="108" width="31" height="41" rx="3" fill="{TIE}" stroke="{INK}" stroke-width="3"/></g>')
ARM_R = (shape("M130,94 C141,97 147,110 148,121 Q148,127 145,130 L137,139 L127,131 L134,122 L125,107 Z", SUIT) + pins("M134,102 Q141,112 141,123")
         + f'<g transform="translate(133 138) rotate(38)"><rect x="-8" y="-8.5" width="16" height="6" rx="2" fill="{WHITE}" stroke="{INK}" stroke-width="2.4"/><ellipse cy="4" rx="8.8" ry="8" fill="{FUR}" stroke="{INK}" stroke-width="3"/>{line("M-3,6 v4 M3,6 v4", 2)}</g>')
# Head
EAR = shape("M64,48 C56,36 60,24 71,25 C80,26 85,33 86,40 Z", FUR) + solid("M68.5,42 C64,35 67,30.5 72,31 C76,32 78,35 79,38 Z", CREAM)
HEAD = shape("M100,30 C122,30 135,43 136,60 C137,67 141,72 139,77 Q135,81 130,82 C123,92 112,96 100,96 C88,96 77,92 70,82 Q65,81 61,77 C59,72 63,67 64,60 C65,43 78,30 100,30 Z", FUR)
CHEEK = solid("M66,77 C70,71 78,72 84,76 L84,91 C78,89 74,86 71,81 Q67,80 66,77 Z", CREAM)
MUZZLE = f'<path d="M100,73 C106,68 119,73 119,82 L120,90 C113,93.3 107,94.5 100,94.5 C93,94.5 87,93.3 80,90 L81,82 C81,73 94,68 100,73 Z" fill="{CREAM}"/>'
STRIPE_TOP = solid("M97.6,32 H102.4 L100,49 Z M88,33.5 L93,32 L95,44 Z M112,33.5 L107,32 L105,44 Z")
STRIPE_S = solid("M65,56 L77,60 L64.5,61.5 Z M63.5,66.5 L75,67.5 L62.5,72 Z")
NOSE = solid("M93.5,72.5 Q100,69.5 106.5,72.5 Q105,79 100,80 Q95,79 93.5,72.5 Z")
MOUTH = line("M100,79 v3.5 M100,82.5 q-5,5 -11,1.5 M100,82.5 q6,5.5 13,-.5", 2.8)
def eye(x, s):
    """Calm, half-lidded. s=-1 for the left eye: the lid slopes to the nose."""
    a, b = (58, 59.5) if s < 0 else (59.5, 58)
    return (f'<ellipse cx="{x}" cy="63" rx="8" ry="8" fill="{TIE}" stroke="{INK}" stroke-width="2.8"/><circle cx="{x}" cy="64" r="4.4" fill="{INK}"/><circle cx="{x-1.8}" cy="62.2" r="1.7" fill="{WHITE}"/>'
            f'<path d="M{x-10},{a} L{x-9},52 H{x+9} L{x+10},{b} Z" fill="{FUR}"/>{line(f"M{x-9.5},{a} L{x+9.5},{b}", 3.2)}')
BROW = f'<ellipse cx="84" cy="50.5" rx="6" ry="3" fill="{CREAM}" transform="rotate(12 84 50.5)"/>'
EYES = eye(84.5, -1) + eye(115.5, 1)


def sleeve(d):
    """The left arm out of the pocket: it starts at the shoulder, at 71,102."""
    return line(d, 21) + line(d, 15, SUIT)


def hand(x, y, rot=0):
    """A cuff and a paw; at rot 0 the arm comes from above."""
    return (f'<g transform="translate({x} {y}) rotate({rot})"><rect x="-8.5" y="-9" width="17" height="6.5" rx="2" fill="{WHITE}" stroke="{INK}" stroke-width="2.4"/>'
            f'<ellipse cy="4" rx="9" ry="8.2" fill="{FUR}" stroke="{INK}" stroke-width="3"/>{line("M-3,6 v4 M3,6 v4", 2)}</g>')


def card(x, y, body, w=36, h=25, cls="", rot=0):
    return (f'<g transform="translate({x} {y}) rotate({rot})"><g class="{cls}"><rect x="{-w / 2}" y="{-h / 2}" width="{w}" height="{h}" rx="4" fill="{CREAM}" stroke="{INK}" stroke-width="3"/>{body}</g></g>')


def tiger(title, *, css="", eyes=EYES, mouth=MOUTH, tie=TIE_, arm=ARM_L, folder=FOLDER, back="", front=""):
    """The one character. A pose fills the slots; it never redraws or rescales the rest."""
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="200" height="200" role="img"><title>Chief, {title}</title><style>.b{{transform-origin:100px 178px}}.h{{transform-origin:100px 92px}}.tail{{transform-origin:124px 150px}}{css}</style>
<ellipse class="shadow" cx="100" cy="180" rx="42" ry="4.5" fill="{INK}" opacity=".15"/>{back}<g class="b">{TAIL}{LEGS}<g transform="translate(0 -7)">{JACKET}{JPINS}{SHIRT}{tie}{LAPELS}{folder}{ARM_R}
<g class="h">{EAR}{mirror(EAR)}{HEAD}{CHEEK}{mirror(CHEEK)}{STRIPE_TOP}{STRIPE_S}{mirror(STRIPE_S)}{BROW}{mirror(BROW)}{MUZZLE}<g class="eyes">{eyes}</g><g class="mouth">{mouth}</g>{NOSE}</g>
<g class="arm">{arm}</g></g></g>{front}</svg>
'''


BREATHE = ".b{animation:br 3.6s ease-in-out infinite}@keyframes br{50%{transform:scale(1.005,1.015)}}"
SWAY = ".tail{animation:sw 3.2s ease-in-out infinite alternate}@keyframes sw{from{transform:rotate(-4deg)}to{transform:rotate(5deg)}}"
BLINK = (".eyes{transform-box:fill-box;transform-origin:50% 60%;animation:bl 5.5s infinite}"
         "@keyframes bl{0%,91%,97%,100%{transform:none}94%{transform:scaleY(.1)}}")
SMILE = line("M100,79 v3.5 M100,82.5 q-6,6.5 -13,0 M100,82.5 q6,6.5 13,0", 2.8)


def pose_idle():
    return tiger("on top of it", css=BREATHE + SWAY + BLINK)


def pose_working():
    # Three cards on the left: the bottom one goes to the top, over and over.
    text = line("M-11,-4 H11 M-11,4 H4", 2.6)
    urgent = f'<rect x="-18" y="-12.5" width="36" height="25" rx="4" fill="{TIE}" stroke="{INK}" stroke-width="3"/>' + line("M-11,-4 H11 M-11,4 H4", 2.6, WHITE)
    css = SWAY + BLINK + (".up{animation:up 3.2s ease-in-out infinite}@keyframes up{0%,18%{transform:none}50%,88%{transform:translateY(-64px)}100%{transform:translateY(-64px)}}"
                  ".dn{animation:dn 3.2s ease-in-out infinite}@keyframes dn{0%,22%{transform:none}50%,100%{transform:translateY(32px)}}"
                  ".cards{animation:cd 3.2s linear infinite}@keyframes cd{0%{opacity:0}6%,93%{opacity:1}100%{opacity:0}}"
                  ".arm{transform-origin:71px 102px;animation:am 3.2s ease-in-out infinite}@keyframes am{0%,18%{transform:rotate(-20deg)}50%,88%{transform:rotate(38deg)}100%{transform:rotate(-20deg)}}"
                  ".h{animation:lk 3.2s ease-in-out infinite}@keyframes lk{0%,18%,100%{transform:rotate(-4deg)}50%,88%{transform:rotate(1deg)}}")
    cards = f'<g class="cards">{card(24, 74, text, cls="dn")}{card(24, 106, text, cls="dn")}{card(24, 138, urgent, cls="up")}</g>'
    look = "".join(e for e in (gaze(84.5, -1, -2.5), gaze(115.5, 1, -2.5)))
    return tiger("putting things in order", css=css, eyes=look, back=cards, arm=sleeve("M71,102 Q62,114 51,117") + hand(45, 119, 72))


def gaze(x, s, dx):
    """The eye of the base with the pupil moved: it looks at its work."""
    return eye(x, s).replace(f'cx="{x}" cy="64"', f'cx="{x + dx}" cy="64"').replace(f'cx="{x - 1.8}"', f'cx="{x - 1.8 + dx}"')


def open_eye(x):
    return (f'<ellipse cx="{x}" cy="62" rx="8.5" ry="9" fill="{TIE}" stroke="{INK}" stroke-width="2.8"/><circle cx="{x}" cy="62" r="4.8" fill="{INK}"/><circle cx="{x - 1.8}" cy="60" r="1.8" fill="{WHITE}"/>')


def pose_waiting():
    # The pen is for you: the decision is yours.
    q, q_css = question(TIE, 158, 58)
    pen = (f'<g transform="translate(35 92) rotate(-28)"><path d="M-4,12 V-20 Q0,-25 4,-20 V12 L0,21 Z" fill="{TIE}" stroke="{INK}" stroke-width="2.8" stroke-linejoin="round"/>'
           f'<path d="M-4,12 H4 L0,21 Z" fill="{CREAM}" stroke="{INK}" stroke-width="2.4" stroke-linejoin="round"/>{line("M4,-17 h4 v13", 2.4)}</g>')
    css = SWAY + BLINK + q_css + (".arm{transform-origin:71px 102px;animation:of 2.4s ease-in-out infinite alternate}@keyframes of{from{transform:rotate(-3deg)}to{transform:rotate(5deg)}}"
                                 ".h{animation:tl 3.6s ease-in-out infinite}@keyframes tl{0%,100%{transform:rotate(2deg)}50%{transform:rotate(5deg)}}")
    return tiger("your call", css=css, eyes=open_eye(84.5) + open_eye(115.5), arm=sleeve("M71,102 Q56,128 44,107") + pen + hand(39, 99, 148), front=q)


def pose_error():
    spirals, spin = dizzy((84.5, 115.5), 62)
    eyes = "".join(f'<circle cx="{x}" cy="62" r="11" fill="{CREAM}" stroke="{INK}" stroke-width="2.8"/>' for x in (84.5, 115.5)) + spirals
    thrown = (shape("M96,103 C88,110 86,118 74,117 L62,126 L60,113 C72,110 80,102 90,98 Z", TIE, 2.4) + shape("M94,95 H106 L103.5,104 H96.5 Z", TIE, 2.4))
    text = line("M-7,-7 H7 M-7,0 H7 M-7,7 H2", 2.4)
    sheets = "".join(card(x, y, text, 24, 30, f"fl f{i}", r) for i, (x, y, r) in enumerate(((26, 62, -18), (22, 128, 14), (174, 52, 20))))
    css = SWAY + spin + (".b{animation:wob 1.4s ease-in-out infinite alternate}@keyframes wob{from{transform:rotate(-3.5deg)}to{transform:rotate(3.5deg)}}"
                         ".fl{animation:fl 1.7s ease-in-out infinite alternate}.f1{animation-delay:-.6s}.f2{animation-delay:-1.1s}@keyframes fl{from{transform:translateY(-6px) rotate(-9deg)}to{transform:translateY(8px) rotate(9deg)}}")
    return tiger("papers everywhere", css=css, eyes=eyes, mouth=line("M88,86 q6,-6 12,0 q6,6 12,0", 3), tie="", front="", back=sheets,
                 arm=thrown + ARM_L)


def pose_call():
    one = line("M-5,-7 L1,-12 V11 M-6,11 H8", 5.5, WHITE)
    sign = f'<rect x="-17" y="-22" width="34" height="42" rx="5" fill="{TIE}" stroke="{INK}" stroke-width="3"/>{one}'
    rays = f'<g class="ry">{line("M8,50 L2,45 M30,21 V13 M52,25 L57,18", 4.5, TIE)}</g>'
    css = SWAY + BLINK + (".arm{transform-origin:71px 102px;animation:cl 1.6s cubic-bezier(.3,0,.3,1) infinite}@keyframes cl{0%,60%,100%{transform:none}25%{transform:translateY(-4px) rotate(3deg)}}"
                         ".ry{animation:ry 1.6s ease-in-out infinite}@keyframes ry{0%,60%,100%{opacity:.25}25%{opacity:1}}")
    return tiger("this one first", css=css, mouth=SMILE, arm=sleeve("M71,102 Q46,126 36,101") + f'<g transform="translate(31 60) rotate(-6)">{sign}</g>' + hand(34, 90, 172), front=rays)


def pose_handled():
    shut = line("M76,62 q8.5,8 17,0", 4) + line("M107,62 q8.5,8 17,0", 4)
    badge = (f'<g transform="translate(28 62)"><g class="ok"><circle r="19" fill="{TIE}" stroke="{INK}" stroke-width="3"/>{line("M-8.5,.5 L-2.5,7 L9,-6.5", 5.5, WHITE)}</g></g>')
    css = SWAY + BREATHE + (".arm{animation:ad .8s ease-in-out infinite alternate}@keyframes ad{from{transform:translate(-1px,1px)}to{transform:translate(1px,-1px)}}"
                           ".ok{animation:ok 2.4s ease-in-out infinite}@keyframes ok{0%,40%,100%{transform:none}18%{transform:scale(1.14) rotate(-6deg)}}"
                           ".h{animation:up 2.4s ease-in-out infinite alternate}@keyframes up{from{transform:none}to{transform:translateY(-1.5px) rotate(-2deg)}}")
    return tiger("nobody has to think about it any more", css=css, eyes=shut, mouth=SMILE, arm=sleeve("M71,102 Q50,128 66,130 Q76,130 84,119") + hand(90, 111, 218), front=badge)


DRAW = {"idle": pose_idle, "working": pose_working, "waiting": pose_waiting, "error": pose_error,
        "call": pose_call, "handled": pose_handled}

if __name__ == "__main__":
    sys.exit(build(PACK, DRAW))

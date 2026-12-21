# Logo « bande fendue » : une bande pleine inclinée, les lettres tracées par de fines fentes.
# On dessine droit sur une grille (hauteur H), puis on incline le tout (skewX -45°).
H = 10.0      # hauteur de la bande
G = 0.7      # largeur d'une fente
R = 0.9       # arrondi des coins de la bande
EXT = 1.5     # une fente qui touche un bord le dépasse, pour couper net

def seg(*pts):
    return "M" + " L".join(f"{x:.2f} {y:.2f}" for x, y in pts)

# Fentes de chaque lettre, en coordonnées locales (x de 0 à w, y de 0 à H)
def E(w):
    s = 5.5
    return [seg((s, 3.3), (w + EXT, 3.3)), seg((s, 6.7), (w + EXT, 6.7))]
def L(w):
    s = 5.5
    return [seg((s, -EXT), (s, 6.6), (w + EXT, 6.6))]
def I(w):
    return []
def O(w):
    s = 5.0
    return [seg((s, 3.1), (w - s, 3.1), (w - s, 6.9), (s, 6.9), (s, 3.1 - G / 2))]
def T(w):
    a, b = 5.8, w - 5.8
    return [seg((-EXT, 3.3), (a, 3.3), (a, H + EXT)), seg((w + EXT, 3.3), (b, 3.3), (b, H + EXT))]
def A(w):
    a, b = 5.5, w - 5.5
    return [seg((a, 2.8), (b, 2.8), (b, 4.6), (a, 4.6), (a, 2.8 - G / 2)),
            seg((a, H + EXT), (a, 7.0), (b, 7.0), (b, H + EXT))]
def B(w):
    a, b = 5.5, w - 4.5
    return [seg((a, 2.6), (b, 2.6), (b, 4.3), (a, 4.3), (a, 2.6 - G / 2)),
            seg((a, 5.7), (b, 5.7), (b, 7.4), (a, 7.4), (a, 5.7 - G / 2)),
            seg((w + EXT, 5.0), (w - 2.2, 5.0))]
def SEP(w):  # séparateur entre les deux mots : une barre fine
    return []

GLYPHS = {"E": (E, 16.0), "L": (L, 16.0), "I": (I, 5.5), "O": (O, 17.0), "T": (T, 16.0), "A": (A, 17.0), "B": (B, 16.0), "|": (SEP, 2.2)}

def band(word, uid):
    x = 0.0
    slits = []
    for i, ch in enumerate(word):
        fn, w = GLYPHS[ch]
        if i > 0:  # fente verticale entre deux lettres, sur toute la hauteur
            slits.append(seg((x, -EXT), (x, H + EXT)))
            x += G
        for d in fn(w):
            # translation de la fente dans la bande
            import re
            nums = list(map(float, re.findall(r"-?\d+\.?\d*", d)))
            pts = [(nums[k] + x, nums[k + 1]) for k in range(0, len(nums), 2)]
            slits.append(seg(*pts))
        x += w
    W = x
    mask = "".join(f'<path d="{d}" stroke="#000" stroke-width="{G}" fill="none" stroke-linejoin="miter"/>' for d in slits)
    vbw = W + H  # l'inclinaison ajoute H en largeur
    body = (f'<defs><mask id="m{uid}" maskUnits="userSpaceOnUse" x="-5" y="-5" width="{W+10}" height="{H+10}">'
            f'<rect x="-5" y="-5" width="{W+10}" height="{H+10}" fill="#fff"/>{mask}</mask></defs>'
            f'<g transform="translate({H} 0) skewX(-45)"><rect width="{W:.2f}" height="{H}" rx="{R}" fill="currentColor" mask="url(#m{uid})"/></g>')
    return vbw, body

def svg(word, uid, sub=None):
    vbw, body = band(word, uid)
    if not sub:
        return f'<svg viewBox="0 0 {vbw:.2f} {H}" xmlns="http://www.w3.org/2000/svg">{body}</svg>'
    # Signature sous la bande : nom en mono gras italique + barres obliques
    slashes = "".join(f'<rect x="{0}" y="0" width="0.9" height="2.2" transform="translate({vbw*0.5 + i*1.45:.2f} {H+2.2}) skewX(-30)" fill="currentColor"/>' for i in range(int((vbw*0.48)/1.45)))
    text = f'<text x="0.4" y="{H+4.35}" font-family="Space Mono" font-weight="700" font-style="italic" font-size="2.45" letter-spacing="0.12" fill="currentColor">{sub}</text>'
    return f'<svg viewBox="0 0 {vbw:.2f} {H+5}" xmlns="http://www.w3.org/2000/svg">{body}{text}{slashes}</svg>'

variants = [
    ("A · Mot complet", svg("ELIOT|LAB", "a")),
    ("B · Mot + signature", svg("ELIOT|LAB", "b", "ELIOT HANTUTE")),
    ("C · Monogramme EL (barre de navigation)", svg("EL", "c")),
]
open("A.svg","w").write(variants[0][1]); open("B.svg","w").write(variants[1][1]); open("C.svg","w").write(variants[2][1])
rows = []
for i, (label, s) in enumerate(variants):
    small = s.replace('id="m', f'id="s{i}m').replace('url(#m', f'url(#s{i}m')
    dark = s.replace('id="m', f'id="d{i}m').replace('url(#m', f'url(#d{i}m')
    rows.append(f'<div class="row"><div class="lbl">{label}</div><div class="big green">{s}</div><div class="big dark">{dark}</div><div class="nav">{small}<span>PROJETS&nbsp;&nbsp;LABO&nbsp;&nbsp;OFFRES</span></div></div>')
open("preview.html","w").write('''<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Space+Mono:ital,wght@1,700&display=swap" rel="stylesheet">
<style>body{margin:0;font:12px monospace;background:#fff}.row{display:grid;grid-template-columns:200px 1fr 1fr 360px;align-items:center;border-bottom:1px solid #ddd}
.lbl{padding:16px}.big{padding:34px 30px;display:flex;justify-content:center}.big svg{width:100%;max-width:420px;height:auto}
.green{background:#c7cdb8;color:#e2725b}.dark{background:#0b0b0b;color:#f2f2f2}
.nav{display:flex;align-items:center;gap:22px;padding:0 20px;height:64px;color:#09090b}.nav svg{height:22px;width:auto}.nav span{letter-spacing:.3em;font-size:10px;color:#666}
.row:nth-child(3) .big svg{max-width:200px}</style></head><body>''' + "".join(rows) + "</body></html>")

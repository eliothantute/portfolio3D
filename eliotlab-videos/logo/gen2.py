# Variantes du monogramme EL, sur une grille régulière (trait 7,5 ; rayon 7 ; espaces 2,75)
SW, GAP, GROOVE = 7.5, 2.75, 1.5

def svg(paths_back, paths_front, uid, dx=0):
    """paths_back : formes derrière (creusées autour des formes de devant) ; paths_front : devant."""
    knock = "".join(f'<path d="{d}" stroke="#000" stroke-width="{SW + 2*GAP}"/>' for d in paths_front)
    groove_b = "".join(f'<path d="{d}" stroke="#000" stroke-width="{GROOVE}"/>' for d in paths_back)
    groove_f = "".join(f'<path d="{d}" stroke="#000" stroke-width="{GROOVE}"/>' for d in paths_front)
    back = "".join(f'<path d="{d}" stroke="currentColor" stroke-width="{SW}" mask="url(#b{uid})"/>' for d in paths_back)
    front = "".join(f'<path d="{d}" stroke="currentColor" stroke-width="{SW}" mask="url(#f{uid})"/>' for d in paths_front)
    return f'''<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linejoin="round"><g transform="translate({dx} 0)">
<defs><mask id="b{uid}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="56" height="56"><rect x="-4" y="-4" width="56" height="56" fill="#fff"/>{groove_b}{knock}</mask>
<mask id="f{uid}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="56" height="56"><rect x="-4" y="-4" width="56" height="56" fill="#fff"/>{groove_f}</mask></defs>
{back}{front}</g></svg>'''

# Piste A « nid » : le L est logé sous le toit du E, sans croisement ; base continue
A_E = ["M39 8H16a7 7 0 0 0-7 7V33a7 7 0 0 0 7 7H21.5", "M9 24H21.5"]
A_L = ["M28 14.5V33a7 7 0 0 0 7 7H39"]
# Piste B « tissé » : même grille, la barre du milieu du E passe derrière le L et ressort, alignée sur le toit et la base
B_E = ["M39 8H16a7 7 0 0 0-7 7V33a7 7 0 0 0 7 7H21.5", "M9 24H39"]
B_L = A_L

old = open('markL.svg').read()
variants = [("Actuel", lambda u: old.replace('id="bx"', f'id="b{u}"').replace('#bx', f'#b{u}').replace('id="fx"', f'id="f{u}"').replace('#fx', f'#f{u}').replace('id="by"', f'id="b{u}"').replace('#by', f'#b{u}').replace('id="fy"', f'id="f{u}"').replace('#fy', f'#f{u}')),
            ("A · nid", lambda u: svg(A_E, A_L, u, 1.9)),
            ("B · tissé", lambda u: svg(B_E, B_L, u, 1.9))]
cells = []
n = 0
for label, mk in variants:
    for cls in ("d", "l", "d s"):
        n += 1
        cells.append(f'<div class="c {cls}">{mk(str(n))}<span>{label}</span></div>')
open('preview2.html', 'w').write('''<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;display:grid;grid-template-columns:repeat(3,360px)}
.c{height:300px;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;font:12px monospace}
.c svg{width:190px;height:190px}.d{background:#0b0b0b;color:#f2f2f2}.l{background:#fff;color:#09090b}
.s svg{width:32px;height:32px}
</style></head><body>''' + "".join(cells) + '</body></html>')
open('A.svg','w').write(svg(A_E, A_L, 'a', 1.9)); open('B.svg','w').write(svg(B_E, B_L, 'b', 1.9))

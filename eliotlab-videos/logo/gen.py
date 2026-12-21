# Génère les variantes du monogramme EL et une page d'aperçu
E = "M36 5H14a7 7 0 0 0-7 7V26a7 7 0 0 0 7 7H36M7 19H33"
L = "M23.5 13.5V36a7 7 0 0 0 7 7H43"
SW, GAP, GROOVE = 8.5, 2.6, 1.5

def mark(front, uid):
    back = L if front == "E" else E
    fr = E if front == "E" else L
    return f'''<svg viewBox="0 0 48 48" xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="butt" stroke-linejoin="round">
  <defs>
    <mask id="b{uid}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="56" height="56">
      <rect x="-4" y="-4" width="56" height="56" fill="#fff"/>
      <path d="{back}" stroke="#000" stroke-width="{GROOVE}"/>
      <path d="{fr}" stroke="#000" stroke-width="{SW + 2*GAP}"/>
    </mask>
    <mask id="f{uid}" maskUnits="userSpaceOnUse" x="-4" y="-4" width="56" height="56">
      <rect x="-4" y="-4" width="56" height="56" fill="#fff"/>
      <path d="{fr}" stroke="#000" stroke-width="{GROOVE}"/>
    </mask>
  </defs>
  <path d="{back}" stroke="currentColor" stroke-width="{SW}" mask="url(#b{uid})"/>
  <path d="{fr}" stroke="currentColor" stroke-width="{SW}" mask="url(#f{uid})"/>
</svg>'''

open('markE.svg','w').write(mark("E","x"))
open('markL.svg','w').write(mark("L","y"))
cells=[]
n=0
for front in ("L",):
    for cls in ("d","l","d s"):
        n+=1
        cells.append(f'<div class="c {cls}">{mark(front,str(n))}<span>{"E devant" if front=="E" else "L devant"}</span></div>')
open('preview.html','w').write('''<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;display:grid;grid-template-columns:repeat(3,420px)}
.c{height:340px;display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;font:12px monospace}
.c svg{width:200px;height:200px}.d{background:#0b0b0b;color:#f2f2f2}.l{background:#fff;color:#09090b}
.s svg{width:40px;height:40px}
</style></head><body>'''+"".join(cells)+'</body></html>')

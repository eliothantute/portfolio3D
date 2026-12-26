import { useFrame } from "@react-three/fiber";
import type { ThreeEvent } from "@react-three/fiber";
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { deskCursor } from "@/src/diorama/lib/scroll";
import { play } from "@/src/diorama/lib/sound";

/**
 * Paquet qui se froisse (chips). Le maillage du paquet (~20 000 sommets) est déformé sur le processeur :
 *  - une pression (clic, ou glisser le doigt / la souris sur le paquet) enfonce les sommets autour du point touché, avec des plis
 *    (crêtes sinusoïdales dans des directions aléatoires) et un léger pincement vers le point de pression ;
 *  - la déformation est PLASTIQUE : le paquet garde sa forme froissée, il ne revient pas d'un coup ;
 *  - puis il se regonfle doucement (≈ 30 s) : chaque sommet a sa propre vitesse (les plis fins se défont avant les gros) et, au
 *    début de la reprise, le retour est plus lent (le plastique « résiste »), puis il accélère ;
 *  - le paquet perd un peu de volume tant qu'il est froissé (il s'affaisse), et rebondit légèrement à chaque pression.
 * Les normales sont recalculées à chaque image tant que quelque chose bouge (puis plus rien : aucun coût au repos).
 */
const MAX_DISP = 0.2;      // déplacement maximal d'un sommet (unités du modèle ; le paquet fait ~1 de large)
const PRESS_RADIUS = 0.07;  // rayon d'une pression, en mètres
const REFILL = 14;         // temps de regonflage, en secondes (ordre de grandeur)

export function Crumple({ children }: { children: React.ReactNode }) {
  const group = useRef<THREE.Group>(null);
  const st = useRef<{
    mesh: THREE.Mesh; n: number; orig: Float32Array; nrm: Float32Array; p: Float32Array; tau: Float32Array; ph: Float32Array;
    cx: number; ymin: number; ymax: number; active: boolean; deflate: number; bounce: number; bounceT: number; scale: number;
  } | null>(null);
  const pressing = useRef(false);
  const last = useRef<[number, number]>([-999, -999]);
  const clock = useRef(0);
  const lastSound = useRef(-10);

  // prépare le maillage dès qu'il est chargé (le groupe est monté une fois le modèle prêt, mais on réessaie à chaque image au besoin)
  const setup = () => {
    if (st.current || !group.current) return;
    let mesh: THREE.Mesh | null = null;
    group.current.traverse((o) => { const m = o as THREE.Mesh; if (!mesh && m.isMesh && m.geometry?.attributes?.position) mesh = m; });
    if (!mesh) return;
    const m = mesh as THREE.Mesh;
    m.geometry = m.geometry.clone(); // la géométrie du cache (useGLTF) reste intacte
    const src = m.geometry.attributes.position; // (peut être entrelacé ou quantifié : on recopie en Float32 simple)
    const n = src.count;
    const fp = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { fp[i * 3] = src.getX(i); fp[i * 3 + 1] = src.getY(i); fp[i * 3 + 2] = src.getZ(i); }
    const pos = new THREE.BufferAttribute(fp, 3);
    pos.setUsage(THREE.DynamicDrawUsage);
    m.geometry.setAttribute("position", pos);
    // normales : attribut Float32 neuf lui aussi (les originaux sont entrelacés et quantifiés : les réécrire corromprait les autres attributs)
    const nattr = new THREE.BufferAttribute(new Float32Array(n * 3), 3);
    nattr.setUsage(THREE.DynamicDrawUsage);
    m.geometry.setAttribute("normal", nattr);
    m.geometry.computeVertexNormals();
    const nrm = (m.geometry.attributes.normal.array as Float32Array).slice();
    const tau = new Float32Array(n), ph = new Float32Array(n);
    let ymin = 1e9, ymax = -1e9;
    for (let i = 0; i < n; i++) {
      const y = pos.getY(i); ymin = Math.min(ymin, y); ymax = Math.max(ymax, y);
      // aléa fonction de la POSITION (pas de l'indice) : les sommets dupliqués le long des coutures UV se déplacent pareil, sans fissures
      const h = Math.abs(Math.sin(Math.round(fp[i * 3] * 400) * 12.9898 + Math.round(fp[i * 3 + 1] * 400) * 78.233 + Math.round(fp[i * 3 + 2] * 400) * 37.719) * 43758.5453) % 1;
      tau[i] = REFILL * (0.55 + 0.9 * h); // vitesses de reprise différentes
      ph[i] = h * 6.2831;
    }
    m.geometry.computeBoundingSphere();
    st.current = { mesh: m, n, orig: (pos.array as Float32Array).slice(), nrm, p: new Float32Array(n * 3), tau, ph, cx: 0, ymin, ymax, active: false, deflate: 0, bounce: 0, bounceT: 0, scale: 1 };
    if (import.meta.env.DEV) (globalThis as { __bag?: unknown }).__bag = { press: (x: number, y: number, z: number, amt = 1) => press(new THREE.Vector3(x, y, z), amt) };
  };

  // applique une pression au point `world` (m), d'intensité `amt` (0..1)
  const press = (world: THREE.Vector3, amt: number, dirWorld: THREE.Vector3 = new THREE.Vector3(0, -1, 0)) => {
    setup();
    const s = st.current; if (!s) return;
    s.mesh.updateWorldMatrix(true, false);
    const ws = new THREE.Vector3(); s.mesh.getWorldScale(ws);
    const k = (ws.x + ws.y + ws.z) / 3 || 1; // mètres par unité du modèle
    s.scale = k;
    const h = s.mesh.worldToLocal(world.clone());
    // direction de la pression, dans le repère du modèle (le doigt / la souris enfonce le paquet le long du rayon de visée)
    const dl = dirWorld.clone().transformDirection(s.mesh.matrixWorld.clone().invert()).normalize();
    const R = PRESS_RADIUS / k, R2 = R * R;
    const { orig, nrm, p, n, ph } = s;
    for (let i = 0; i < n; i++) {
      const x = orig[i * 3], y = orig[i * 3 + 1], z = orig[i * 3 + 2];
      const dx = x - h.x, dy = y - h.y, dz = z - h.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R2) continue;
      const w = (1 - Math.sqrt(d2) / R) ** 2 * amt;
      // plis : crêtes dans deux directions, profondeur 0 à 1 (jamais vers l'extérieur de plus d'un peu)
      // gros plis (lisibles de loin) + plis fins
      const ridge = 0.6 * Math.sin(x * 30 + z * 18 + 1.3) * Math.sin(z * 26 - y * 20 + 0.7) + 0.4 * Math.sin(x * 85 + z * 40 + 0.4) * Math.sin(z * 75 - y * 50 + 0.7);
      // seule la face tournée vers la pression est enfoncée (sinon les deux faces du paquet se traversent et se déchiquettent)
      const facing = -(nrm[i * 3] * dl.x + nrm[i * 3 + 1] * dl.y + nrm[i * 3 + 2] * dl.z);
      if (facing < 0.05) continue;
      const fs = Math.min(1, Math.max(0, (facing - 0.05) / 0.55)); // transition douce : pas de falaise entre sommets voisins
      const cur = Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      const room = Math.max(0, 1 - cur / MAX_DISP); // saturation : plus c'est froissé, moins ça s'enfonce (plastique déjà plié)
      const depth = w * fs * fs * (0.6 + 0.8 * ridge) * 0.6 * room;
      p[i * 3] += dl.x * depth - dx * w * 0.03;
      p[i * 3 + 1] += dl.y * depth - dy * w * 0.03;
      p[i * 3 + 2] += dl.z * depth - dz * w * 0.03;
      const l = Math.hypot(p[i * 3], p[i * 3 + 1], p[i * 3 + 2]);
      if (l > MAX_DISP) { const c = MAX_DISP / l; p[i * 3] *= c; p[i * 3 + 1] *= c; p[i * 3 + 2] *= c; }
    }
    s.deflate = Math.min(1, s.deflate + 0.18 * amt);
    s.bounce = Math.min(1, s.bounce + 0.6 * amt); s.bounceT = clock.current;
    s.active = true;
    if (clock.current - lastSound.current > 0.12) { lastSound.current = clock.current; play("crinkle"); }
  };

  useEffect(() => {
    const up = () => { pressing.current = false; };
    window.addEventListener("pointerup", up); window.addEventListener("pointercancel", up);
    return () => { window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up); };
  }, []);

  useFrame((state, dt) => {
    clock.current = state.clock.elapsedTime;
    if (!st.current) setup();
    const s = st.current; if (!s) return;
    const g = group.current;
    // rebond du paquet à la pression (ressort amorti), même quand la forme ne bouge plus
    if (g) {
      const t = clock.current - s.bounceT, b = s.bounce * Math.exp(-5 * t) * Math.cos(17 * t);
      const sq = 0.09 * b;
      g.scale.set(1 + sq * 0.45, 1 - sq, 1 + sq * 0.45);
      if (t > 2) s.bounce = 0;
    }
    if (!s.active) return;
    const pos = s.mesh.geometry.attributes.position as THREE.BufferAttribute;
    const arr = pos.array as Float32Array, { orig, p, tau, n } = s;
    let maxL = 0;
    const sag = 1 - 0.22 * s.deflate; // affaissement tant que froissé
    const mid = (s.ymin + s.ymax) / 2;
    for (let i = 0; i < n; i++) {
      const a = i * 3;
      let px = p[a], py = p[a + 1], pz = p[a + 2];
      const l = Math.hypot(px, py, pz);
      if (l > 1e-6) {
        // reprise plastique : lente au début (le plastique résiste), plus vive ensuite
        const k = (0.6 + 0.4 * (1 - Math.min(1, l / MAX_DISP))) / tau[i];
        const f = Math.exp(-k * dt);
        px *= f; py *= f; pz *= f; p[a] = px; p[a + 1] = py; p[a + 2] = pz;
        if (l > maxL) maxL = l;
      } else { p[a] = p[a + 1] = p[a + 2] = 0; }
      arr[a] = orig[a] + px;
      arr[a + 1] = mid + (orig[a + 1] - mid) * sag + py;
      arr[a + 2] = orig[a + 2] + pz;
    }
    s.deflate *= Math.exp(-dt / (REFILL * 0.9));
    pos.needsUpdate = true;
    s.mesh.geometry.computeVertexNormals();
    if (maxL < 2e-4 && s.deflate < 0.002) { // revenu à la forme d'origine : on la restitue exactement et on s'arrête
      arr.set(orig); pos.needsUpdate = true; s.mesh.geometry.computeVertexNormals(); s.active = false; s.deflate = 0;
    }
  });

  const down = (e: ThreeEvent<PointerEvent>) => {
    if (deskCursor.grabbed) return;
    e.stopPropagation();
    pressing.current = true; last.current = [e.nativeEvent.clientX, e.nativeEvent.clientY];
    // un clic = une poignée de pressions rapprochées : un vrai froissement, visible même de loin
    const o = new THREE.Vector3();
    for (let k = 0; k < 4; k++) press(k === 0 ? e.point : o.copy(e.point).add(new THREE.Vector3((Math.random() - 0.5) * 0.03, 0, (Math.random() - 0.5) * 0.03)), 1, e.ray.direction);
  };
  const move = (e: ThreeEvent<PointerEvent>) => {
    if (!pressing.current || deskCursor.grabbed) return;
    const [lx, ly] = last.current, x = e.nativeEvent.clientX, y = e.nativeEvent.clientY;
    if (Math.hypot(x - lx, y - ly) < 7) return;
    e.stopPropagation();
    last.current = [x, y];
    press(e.point, 0.5, e.ray.direction);
  };

  return (
    <group
      ref={group}
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => { if (!deskCursor.grabbed) e.stopPropagation(); }}
      onPointerOver={(e) => { if (deskCursor.grabbed) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { if (!deskCursor.grabbed) document.body.style.cursor = ""; }}
    >
      {children}
    </group>
  );
}

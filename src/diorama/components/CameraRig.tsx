import { useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { NOTEBOOK_FOCUS, NOTEBOOK_POSE, PHONE_POSE, PHONE_POSE_PORTRAIT, WIN, WINDOW_FRAME, sampleCamera } from "@/src/diorama/lib/cameraKeyframes";
import { dirToDesk, toDesk } from "@/src/diorama/lib/stand";
import { phone } from "@/src/diorama/lib/phone";
import { windowView } from "@/src/diorama/lib/windowview";
import { VISIT } from "@/src/diorama/lib/enter";
import { SITE_FULL, deskCursor, focus, notebook, scroll, site } from "@/src/diorama/lib/scroll";

// Caméra pilotée par le scroll : interpole entre les keyframes des 4 chapitres, avec amortissement
// (le scroll Lenis est déjà lissé ; l'amortissement ici lisse les à-coups de ScrollTrigger).
const Y = new THREE.Vector3(0, 1, 0);
const phTarget = new THREE.Vector3(), phPos = new THREE.Vector3(), wnPos = new THREE.Vector3();
const nbOff = new THREE.Vector3(), nbPos = new THREE.Vector3(), nbTarget = new THREE.Vector3();
// site en direct : face à l'écran (centre de la dalle + 0,34 m le long de sa normale (0, 0.31, 0.95))
const SITE_TARGET = toDesk(new THREE.Vector3(0, 0.122, -0.24));
// plongée dans l'écran : la caméra s'arrête à la distance où la dalle (0,286 × 0,186 m) COUVRE exactement la fenêtre,
// puis la page prend le relais en plein écran (événement SITE_FULL)
const SITE_N = dirToDesk(new THREE.Vector3(0, 0.309, 0.951));
const SITE_POS = new THREE.Vector3();
// « tourner la tête » : la souris fait pivoter le regard (lacet ± 24°, tangage ± 11°) et décale un peu la tête
const HEAD_YAW = 0.42, HEAD_PITCH = 0.2, HEAD_SHIFT = 0.06;
const COARSE = typeof window !== "undefined" && matchMedia("(pointer: coarse)").matches; // tactile : pas de « tête »
// tactile : la « tête » suit l'inclinaison du téléphone (gyroscope) ; zéro = la position où l'on tient le téléphone,
// qui se recentre lentement si l'on change de posture. Sur iPhone, l'accès au capteur se demande au premier toucher.
const gyro = { x: 0, y: 0, on: false, g0: null as number | null, b0: null as number | null };
const GYRO_RANGE = 12; // degrés d'inclinaison pour atteindre l'amplitude maximale
function onOrient(e: DeviceOrientationEvent) {
  if (e.gamma == null || e.beta == null) return;
  if (gyro.g0 == null || gyro.b0 == null) { gyro.g0 = e.gamma; gyro.b0 = e.beta; }
  gyro.g0 += (e.gamma - gyro.g0) * 0.004;
  gyro.b0 += (e.beta - gyro.b0) * 0.004;
  gyro.x = THREE.MathUtils.clamp((e.gamma - gyro.g0) / GYRO_RANGE, -1, 1);
  gyro.y = THREE.MathUtils.clamp((e.beta - gyro.b0) / GYRO_RANGE, -1, 1);
  gyro.on = true;
}
function startGyro() {
  if (typeof window === "undefined" || !("DeviceOrientationEvent" in window)) return () => {};
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => {};
  const DOE = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
  let attached = false;
  const attach = () => { if (!attached) { attached = true; window.addEventListener("deviceorientation", onOrient); } };
  // iOS : l'autorisation doit être demandée pendant un vrai geste (clic / fin de toucher) ; on réessaie à chaque geste
  // tant qu'elle n'est ni accordée ni refusée (un toucher qui fait défiler peut ne pas compter comme un geste).
  const gestures = ["click", "touchend", "pointerup"] as const;
  const stopAsking = () => gestures.forEach((g) => window.removeEventListener(g, ask));
  let asking = false;
  function ask() {
    if (asking) return;
    asking = true;
    DOE.requestPermission!().then((r) => { asking = false; if (r === "granted") { attach(); stopAsking(); } else if (r === "denied") stopAsking(); }).catch(() => { asking = false; });
  }
  if (typeof DOE.requestPermission === "function") gestures.forEach((g) => window.addEventListener(g, ask));
  else attach();
  return () => { stopAsking(); window.removeEventListener("deviceorientation", onOrient); };
}
// tactile : glisser le doigt vers la droite fait tourner la caméra vers la droite (et inversement). Le glissement vertical
// reste le défilement natif (touch-action: pan-y sur le calque). Au lâcher, le regard revient doucement au centre.
const touchLook = { down: false, id: -1, lastX: 0, target: 0, cur: 0 };
const TOUCH_SPAN = 0.55; // part de la largeur d'écran à parcourir pour atteindre l'amplitude maximale
function startTouchLook() {
  const down = (e: PointerEvent) => {
    if (e.pointerType !== "touch" || (e.target as HTMLElement | null)?.closest?.("button, a, [data-sound-toggle]")) return;
    touchLook.down = true; touchLook.id = e.pointerId; touchLook.lastX = e.clientX;
  };
  const move = (e: PointerEvent) => {
    if (!touchLook.down || e.pointerId !== touchLook.id) return;
    const dx = e.clientX - touchLook.lastX;
    touchLook.lastX = e.clientX;
    touchLook.target = THREE.MathUtils.clamp(touchLook.target + dx / (window.innerWidth * TOUCH_SPAN), -1, 1);
  };
  const up = (e: PointerEvent) => { if (e.pointerId === touchLook.id) touchLook.down = false; };
  window.addEventListener("pointerdown", down, { passive: true });
  window.addEventListener("pointermove", move, { passive: true });
  window.addEventListener("pointerup", up, { passive: true });
  window.addEventListener("pointercancel", up, { passive: true });
  return () => {
    window.removeEventListener("pointerdown", down); window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", up); window.removeEventListener("pointercancel", up);
  };
}
const hDir = new THREE.Vector3(), hRight = new THREE.Vector3(), hLook = new THREE.Vector3();
const SITE_FOV = 34, SITE_FOV_PORTRAIT = 52;
function coverDistance(fovDeg: number, aspect: number) {
  const tv = Math.tan(THREE.MathUtils.degToRad(fovDeg) / 2), th = tv * aspect;
  return Math.min(0.093 / tv, 0.143 / th) * 0.97; // la plus proche des deux = l'écran déborde légèrement des deux côtés
}

export default function CameraRig() {
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const s = useMemo(
    () => ({ p: 0, v: 0, pos: new THREE.Vector3(), target: new THREE.Vector3(), look: new THREE.Vector3(), hx: 0, hy: 0 }),
    []
  );

  // mobile : gyroscope et glissement latéral démarrent quand le visiteur choisit d'explorer le bureau (le geste sert aussi à l'autorisation iOS)
  useEffect(() => {
    if (!COARSE) return;
    let stop: (() => void) | null = null;
    const start = () => { if (stop) return; const g = startGyro(), t = startTouchLook(); stop = () => { g(); t(); }; };
    window.addEventListener(VISIT, start);
    return () => { window.removeEventListener(VISIT, start); stop?.(); };
  }, []);

  useFrame((state, dt) => {
    if (COARSE) {
      // tactile : le défilement natif avance par à-coups (lancer, inertie, arrêt net) → ressort critiquement amorti :
      // la caméra accélère et freine en douceur, sans dépasser ; pas de temps borné (images lentes, onglet repris)
      const h = Math.min(dt, 1 / 20), w = 14;
      s.v += (w * w * (scroll.progress - s.p) - 2 * w * s.v) * h;
      s.p += s.v * h;
    } else s.p += (scroll.progress - s.p) * (1 - Math.exp(-dt * 7));
    // fenêtre plus étroite que 16:9 : on garde le champ HORIZONTAL des keyframes (sinon les objets au bord de la table
    // — ventilateur, PQ — sortent du cadre), plafonné pour ne pas déformer en portrait
    const aspect = state.size.width / state.size.height;
    const portrait = aspect < 0.8; // téléphone / tablette en portrait : keyframes dédiées (cameraKeyframes.ts)
    const fov = portrait ? sampleCamera(s.p, s.pos, s.target, true) : widenForAspect(sampleCamera(s.p, s.pos, s.target), aspect);

    // tête qui suit la souris (lissée, comme un vrai mouvement de tête) ; coupée en plan serré sur l'écran, carnet ou
    // site ouverts, souris du bureau en main (le curseur sert alors à viser l'écran) et sur écran tactile
    // tactile : la tête réagit dès le plan d'ouverture (plus discrète en plan serré : 0,45), sinon l'inclinaison semblait « ne rien faire »
    const headOn = (COARSE && !gyro.on) || deskCursor.grabbed ? 0
      : (COARSE ? THREE.MathUtils.lerp(0.45, 1, THREE.MathUtils.smoothstep(s.p, 0.2, 0.4)) : THREE.MathUtils.smoothstep(s.p, 0.2, 0.4)) * (1 - notebook.e) * (1 - site.e) * (1 - phone.e);
    // glissement du doigt : suivi direct pendant le geste, retour au centre en douceur au lâcher
    if (!touchLook.down) touchLook.target = THREE.MathUtils.damp(touchLook.target, 0, 2.2, dt);
    touchLook.cur = THREE.MathUtils.damp(touchLook.cur, touchLook.target, 26, dt);
    const touchGate = (1 - notebook.e) * (1 - site.e) * (1 - phone.e) * (deskCursor.grabbed ? 0 : 1);
    const hxGoal = THREE.MathUtils.clamp(COARSE ? gyro.x : state.pointer.x, -1, 1) * headOn + touchLook.cur * touchGate;
    s.hx = THREE.MathUtils.damp(s.hx, THREE.MathUtils.clamp(hxGoal, -1.2, 1.2), touchLook.down ? 18 : 4, dt);
    s.hy = THREE.MathUtils.damp(s.hy, THREE.MathUtils.clamp(COARSE ? gyro.y : state.pointer.y, -1, 1) * headOn, 3, dt);

    // carnet ouvert : vol vers une vue penchée sur la double page (NOTEBOOK_FOCUS = spirale)
    notebook.e = THREE.MathUtils.damp(notebook.e, notebook.open ? 1 : 0, 3.2, dt);
    if (notebook.e > 0.001) {
      const e = THREE.MathUtils.smootherstep(notebook.e, 0, 1);
      const yaw = NOTEBOOK_POSE.rotationY;
      // penché au-dessus du carnet, comme pour le lire ; en portrait on recule pour que la double page tienne en largeur
      const off = nbOff.set(0, 0.42, 0.24).multiplyScalar(portrait ? 1.75 : 1).applyAxisAngle(Y, yaw);
      s.pos.lerp(nbPos.set(...NOTEBOOK_FOCUS).add(off), e);
      s.target.lerp(nbTarget.set(...NOTEBOOK_FOCUS), e);
      s.look.lerp(s.target, e); // pas de retard de visée pendant le vol
    }

    // iPhone ouvert : la caméra vient au-dessus du téléphone, bien droit (haut de l'écran en haut de l'image), qui remplit le cadre
    phone.e = THREE.MathUtils.damp(phone.e, phone.open ? 1 : 0, 3.2, dt);
    const phoneFov = portrait ? 38 : 30;
    if (phone.e > 0.001) {
      const e = THREE.MathUtils.smootherstep(phone.e, 0, 1);
      const pose = portrait ? PHONE_POSE_PORTRAIT : PHONE_POSE;
      const tv = Math.tan(THREE.MathUtils.degToRad(phoneFov) / 2), th = tv * aspect;
      const dist = Math.max(0.172 / (2 * tv * 0.86), 0.084 / (2 * th * 0.9)); // 17,2 cm de haut / 8,4 cm de large dans le cadre
      const pitch = THREE.MathUtils.degToRad(82); // presque à la verticale (écran bien lisible, un soupçon de perspective)
      const yaw = pose.rotationY;
      phTarget.set(pose.position[0], 0.006, pose.position[2]);
      // le haut du téléphone est vers -Z local : la caméra se place du côté du bas pour le voir à l'endroit
      phPos.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)).multiplyScalar(dist).add(phTarget);
      s.pos.lerp(phPos, e);
      s.target.lerp(phTarget, e);
      s.look.lerp(s.target, e);
    }

    // fenêtre ouverte : la caméra se pose face à la vitre, au niveau du regard (la souris / le gyroscope fait bouger la tête : parallaxe)
    windowView.e = THREE.MathUtils.damp(windowView.e, windowView.open ? 1 : 0, 2.6, dt);
    const winFov = portrait ? 62 : 34; // portrait : champ plus large pour rester près de la vitre (sinon la caméra recule derrière le MacBook)
    if (windowView.e > 0.001) {
      const e = THREE.MathUtils.smootherstep(windowView.e, 0, 1);
      const tv = Math.tan(THREE.MathUtils.degToRad(winFov) / 2), th = tv * aspect;
      // ordinateur : la vitre remplit ~84 % du cadre ; téléphone (cadre étroit) : elle remplit toute la largeur (un vrai zoom, le cadre déborde un peu)
      const dist = Math.max(WIN.h / (2 * tv * 0.84), WIN.w / (2 * th * (portrait ? 1.04 : 0.84)));
      wnPos.copy(WINDOW_FRAME.center).addScaledVector(WINDOW_FRAME.normal, dist);
      wnPos.y += portrait ? 0.24 : 0.11; // au-dessus du centre : on passe par-dessus la lampe, et le décor incliné se lit mieux
      s.pos.lerp(wnPos, e);
      s.target.lerp(WINDOW_FRAME.center, e);
      s.look.lerp(s.target, e);
    }

    // site ouvert sur l'écran : la caméra se place face à la dalle pour pouvoir naviguer dans le site
    site.e = THREE.MathUtils.damp(site.e, site.index >= 0 ? 1 : 0, site.index >= 0 ? 2.1 : 2.6, dt); // plongée ≈ 2 s, recul un peu plus vif
    if (site.e > 0.001) {
      const e = THREE.MathUtils.smootherstep(site.e, 0, 1);
      SITE_POS.copy(SITE_TARGET).addScaledVector(SITE_N, coverDistance(portrait ? SITE_FOV_PORTRAIT : SITE_FOV, aspect));
      s.pos.lerp(SITE_POS, e);
      s.target.lerp(SITE_TARGET, e);
      s.look.lerp(s.target, e);
    }

    // dev uniquement : caméra libre pour les captures de contrôle (window.__cam = { pos, target, fov })
    const dbg = import.meta.env.DEV ? (globalThis as { __cam?: { pos: number[]; target: number[]; fov: number } }).__cam : undefined;
    if (dbg) { camera.position.fromArray(dbg.pos); camera.lookAt(new THREE.Vector3().fromArray(dbg.target)); focus.fromArray(dbg.target); camera.fov = dbg.fov; camera.updateProjectionMatrix(); return; }
    s.look.lerp(s.target, 1 - Math.exp(-dt * 12));
    // regard tourné : direction de visée pivotée (lacet autour de Y, tangage autour de l'axe droit) + léger décalage
    hDir.subVectors(s.look, s.pos);
    hRight.crossVectors(hDir, Y).normalize();
    const shift = HEAD_SHIFT * (1 + 2.2 * windowView.e); // face à la vitre, la tête se déplace plus : on voit le paysage « bouger » derrière le cadre
    camera.position.copy(s.pos).addScaledVector(hRight, s.hx * shift).addScaledVector(Y, s.hy * shift * 0.5);
    hDir.applyAxisAngle(Y, -s.hx * HEAD_YAW).applyAxisAngle(hRight, s.hy * HEAD_PITCH);
    hLook.copy(camera.position).add(hDir);
    // face à la vitre : la tête glisse mais le regard reste sur la fenêtre (parallaxe pure, rien ne se décentre)
    if (windowView.e > 0.001) hLook.lerp(s.look, THREE.MathUtils.smootherstep(windowView.e, 0, 1));
    camera.lookAt(hLook);
    focus.copy(hLook);
    let f = THREE.MathUtils.lerp(fov, portrait ? 52 : 36, THREE.MathUtils.smootherstep(notebook.e, 0, 1));
    f = THREE.MathUtils.lerp(f, portrait ? SITE_FOV_PORTRAIT : SITE_FOV, THREE.MathUtils.smootherstep(site.e, 0, 1));
    // arrivée dans l'écran → plein écran
    if (site.index >= 0 && !site.full && site.e > 0.985) { site.full = true; window.dispatchEvent(new Event(SITE_FULL)); }
    f = THREE.MathUtils.lerp(f, phoneFov, THREE.MathUtils.smootherstep(phone.e, 0, 1));
    f = THREE.MathUtils.lerp(f, winFov, THREE.MathUtils.smootherstep(windowView.e, 0, 1));
    if (Math.abs(camera.fov - f) > 1e-3) {
      camera.fov = f;
      camera.updateProjectionMatrix();
    }
  });
  return null;
}

const REF_ASPECT = 16 / 9;
function widenForAspect(vfov: number, aspect: number) {
  if (aspect >= REF_ASPECT) return vfov;
  const t = Math.tan(THREE.MathUtils.degToRad(vfov) / 2) * (REF_ASPECT / aspect);
  return Math.min(THREE.MathUtils.radToDeg(2 * Math.atan(t)), 72);
}

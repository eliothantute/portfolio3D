import { useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { useCallback, useEffect, useRef } from "react";
import * as THREE from "three";
import { PHONE_POSE, PHONE_POSE_PORTRAIT } from "@/src/diorama/lib/cameraKeyframes";
import { CLOSE_PHONE, OPEN_PHONE, PHONE_HOVER, PHONE_PROJECTS, phone } from "@/src/diorama/lib/phone";
import { deskCursor } from "@/src/diorama/lib/scroll";
import { useTap } from "@/src/diorama/lib/useTap";
import { EMAIL } from "@/src/components/Contact";
import OptionalModel from "./OptionalModel";
import { H, W, canvasTexture, clock, hitRegion, paintContact, paintLock, runAction, type Action } from "./PhoneScreens";

// iPhone posé sur le bureau (contact).
//  - Au repos : écran de verrouillage (« appel manqué de maman »). Survol : le téléphone vibre, l'écran s'allume, une bulle suit le curseur.
//  - Clic / toucher : la caméra vient au-dessus du téléphone (CameraRig) et son écran devient la fiche de contact façon WhatsApp,
//    dessinée dans un canvas (PhoneScreens.ts) : les boutons sont des zones cliquables lues sur les coordonnées UV du clic.
export function Phone() {
  const root = useRef<THREE.Group>(null);
  const screen = useRef<{ mat: THREE.MeshStandardMaterial; mesh: THREE.Mesh } | null>(null);
  const hovered = useRef(false);
  const portrait = useThree((st) => st.size.width / st.size.height < 0.8); // même critère que CameraRig
  const pose = portrait ? PHONE_POSE_PORTRAIT : PHONE_POSE;

  // état de la fiche (hors React : redessin ponctuel du canvas)
  const ui = useRef({ hover: null as Action | null, copied: false, avatar: null as HTMLImageElement | null, copyTimer: 0 });
  const tex = useRef<{ lock: THREE.CanvasTexture; contact: THREE.CanvasTexture; contactCtx: CanvasRenderingContext2D } | null>(null);
  const redraw = useCallback(() => {
    const t = tex.current;
    if (!t) return;
    paintContact(t.contactCtx, ui.current);
    t.contact.needsUpdate = true;
  }, []);

  // l'heure de l'écran suit l'horloge du visiteur : on repeint les deux écrans quand la minute change
  useEffect(() => {
    let shown = clock();
    const id = window.setInterval(() => {
      const t = tex.current, now = clock();
      if (!t || now === shown) return;
      shown = now;
      paintLock((t.lock.image as HTMLCanvasElement).getContext("2d")!); t.lock.needsUpdate = true;
      redraw();
    }, 15000);
    return () => window.clearInterval(id);
  }, [redraw]);

  const onLoad = useCallback((scene: THREE.Object3D) => {
    const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
    const lc = mk(), cc = mk();
    paintLock(lc.getContext("2d")!);
    const contactCtx = cc.getContext("2d")!;
    tex.current = { lock: canvasTexture(lc), contact: canvasTexture(cc), contactCtx };
    paintContact(contactCtx, ui.current);
    // photo de profil + polices du site chargées après coup : on redessine
    const img = new Image();
    img.onload = () => { ui.current.avatar = img; redraw(); };
    img.src = "/diorama/textures/photo_profile.webp";
    document.fonts?.load("italic 300 30px Fraunces").then(() => document.fonts.load("700 30px 'Space Mono'")).then(() => {
      paintLock(lc.getContext("2d")!); tex.current!.lock.needsUpdate = true; redraw();
    }).catch(() => {});
    scene.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      m.castShadow = true;
      m.receiveShadow = true;
      for (const mat of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[]) {
        if (mat.name !== "wallpaper") continue;
        mat.color.set(0x000000);
        mat.map = null;
        mat.emissive.set(0xffffff);
        mat.emissiveMap = tex.current!.lock;
        mat.emissiveIntensity = 0.9;
        mat.roughness = 0.12;
        mat.envMapIntensity = 1.1;
        mat.needsUpdate = true;
        screen.current = { mat, mesh: m };
        // la dalle du modèle est trouée à l'emplacement de l'îlot : on le comble d'une pastille noire (sinon le boîtier beige se voit)
        scene.getObjectByName("island-pill")?.removeFromParent(); // (le mode strict de React rejoue onLoad en dev)
        m.geometry.computeBoundingBox();
        scene.updateWorldMatrix(true, true);
        const box = m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().copy(scene.matrixWorld).invert().multiply(m.matrixWorld)), w = 0.0206, h = 0.0066, r = h / 2;
        const sh = new THREE.Shape();
        sh.moveTo(-w / 2 + r, -h / 2); sh.lineTo(w / 2 - r, -h / 2); sh.absarc(w / 2 - r, 0, r, -Math.PI / 2, Math.PI / 2, false);
        sh.lineTo(-w / 2 + r, h / 2); sh.absarc(-w / 2 + r, 0, r, Math.PI / 2, (3 * Math.PI) / 2, false);
        const pill = new THREE.Mesh(new THREE.ShapeGeometry(sh, 12), new THREE.MeshBasicMaterial({ color: 0x000000 }));
        pill.name = "island-pill";
        pill.rotation.x = -Math.PI / 2;
        pill.position.set((box.min.x + box.max.x) / 2, box.max.y + 0.0003, box.min.z + (box.max.z - box.min.z) * 0.031);
        scene.add(pill);
      }
    });
  }, [redraw]);

  const uvRegion = (e: ThreeEvent<PointerEvent>) => (screen.current && e.object === screen.current.mesh && e.uv ? hitRegion(e.uv.x, e.uv.y) : null);

  const tap = useTap((e) => {
    if (deskCursor.grabbed) return;
    e.stopPropagation();
    if (!phone.open) { hovered.current = false; hoverTip(false); window.dispatchEvent(new Event(OPEN_PHONE)); return; }
    if (phone.e < 0.8) return; // le vol de caméra n'est pas fini : pas de clic involontaire
    const r = uvRegion(e);
    if (!r) return;
    if (r.id === "back") window.dispatchEvent(new Event(CLOSE_PHONE));
    else if (r.id === "projects") window.dispatchEvent(new Event(PHONE_PROJECTS));
    else if (r.id === "copy") {
      const done = () => { ui.current.copied = true; redraw(); clearTimeout(ui.current.copyTimer); ui.current.copyTimer = window.setTimeout(() => { ui.current.copied = false; redraw(); }, 2000); };
      navigator.clipboard?.writeText(EMAIL).then(done, () => { window.location.href = `mailto:${EMAIL}`; });
    } else runAction(r.id);
  });

  const hoverTip = (on: boolean, e?: ThreeEvent<PointerEvent>) =>
    window.dispatchEvent(new CustomEvent(PHONE_HOVER, { detail: { on, x: e?.nativeEvent.clientX ?? 0, y: e?.nativeEvent.clientY ?? 0 } }));
  useEffect(() => () => { hoverTip(false); document.body.style.cursor = ""; clearTimeout(ui.current.copyTimer); }, []);

  // survol de la fiche ouverte : bouton éclairé + curseur main
  const hoverScreen = (e: ThreeEvent<PointerEvent>) => {
    const r = uvRegion(e)?.id ?? null;
    document.body.style.cursor = r ? "pointer" : "";
    if (r !== ui.current.hover) { ui.current.hover = r; redraw(); }
  };

  useFrame((st, dt) => {
    const g = root.current, sc = screen.current, t = tex.current;
    if (!g) return;
    const time = st.clock.elapsedTime, on = hovered.current && !phone.open;
    // vibreur : par salves, comme un appel entrant (0,35 s de vibration, 0,65 s de pause)
    const buzz = on && time % 1 < 0.35 ? 1 : 0;
    g.position.x = pose.position[0] + buzz * Math.sin(time * 90) * 0.0007;
    g.rotation.y = pose.rotationY + buzz * Math.sin(time * 77) * 0.012;
    if (sc && t) {
      const showContact = phone.open && phone.e > 0.45;
      const want = showContact ? t.contact : t.lock;
      if (sc.mat.emissiveMap !== want) { sc.mat.emissiveMap = want; }
      sc.mat.emissiveIntensity = THREE.MathUtils.lerp(sc.mat.emissiveIntensity, showContact ? 1.25 : on ? 1.5 : 0.9, 1 - Math.exp(-dt * 8));
      // fiche ouverte : moins de reflet du ciel sur la vitre (sinon le bas de l'écran se délave)
      sc.mat.envMapIntensity = THREE.MathUtils.lerp(sc.mat.envMapIntensity, phone.open ? 0.1 : 1.1, 1 - Math.exp(-dt * 8));
      sc.mat.roughness = THREE.MathUtils.lerp(sc.mat.roughness, phone.open ? 0.85 : 0.12, 1 - Math.exp(-dt * 8)); // mate : le soleil ne délave plus l'écran
    }
  });

  return (
    <group
      ref={root}
      position={pose.position}
      rotation={[0, pose.rotationY, 0]}
      onPointerOver={(e) => {
        if (deskCursor.grabbed) return;
        e.stopPropagation();
        if (phone.open) { hoverScreen(e); return; }
        hovered.current = true; document.body.style.cursor = "pointer"; hoverTip(true, e);
      }}
      onPointerMove={(e) => {
        if (phone.open) { hoverScreen(e); return; }
        if (hovered.current) hoverTip(true, e);
      }}
      onPointerOut={() => {
        hovered.current = false; document.body.style.cursor = ""; hoverTip(false);
        if (ui.current.hover) { ui.current.hover = null; redraw(); }
      }}
      {...tap}
    >
      <OptionalModel name="iphone" placeholder={{ size: [0.078, 0.009, 0.163], color: "#1b1d22" }} onLoad={onLoad} />
    </group>
  );
}

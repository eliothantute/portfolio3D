import { useFrame, useThree } from "@react-three/fiber";
import { useGLTF } from "@react-three/drei";
import type React from "react";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { ambience } from "@/src/diorama/lib/ambience";
import { WALL, WIN } from "@/src/diorama/lib/cameraKeyframes";
import { OPEN_WINDOW, windowView } from "@/src/diorama/lib/windowview";
import { deskCursor } from "@/src/diorama/lib/scroll";
import { useTap } from "@/src/diorama/lib/useTap";
import { LITE } from "@/src/diorama/lib/device";

// Fenêtre sur le mur de gauche : un pan de mur à l'échelle de la table, ouvert sur un ciel fait de vos modèles 3D :
//  - jour : skybox « anime » (sphère texturée), nuit : Voie lactée (sphère) ; les deux se fondent selon le bouton jour / nuit ;
//  - un A340 qui traverse le ciel de temps en temps, avec une vraie traînée de fumée (bouffées qui s'élargissent et s'effacent).
// Modèles allégés pour le web (public/diorama/models/window/ : ~370 Ko au total, contre ~7,9 Mo pour les originaux).
const FRAME = 0.014;
// ciels : textures agrandies à 3072 × 1536 (les originaux font 1024 × 512), identiques sur ordinateur et téléphone. Une texture n'est envoyée au GPU
// qu'au premier rendu : le ciel de nuit n'occupe donc aucune mémoire vidéo tant qu'on n'a pas passé la nuit.
const MODELS = { day: "/diorama/models/window/sky_day.glb", night: "/diorama/models/window/sky_night.glb", plane: "/diorama/models/window/plane_a340.glb" };

// portail : un plan invisible dans l'ouverture écrit 1 dans le tampon stencil (là où il n'est pas masqué par un objet devant) ;
// le ciel n'est dessiné que là où le stencil vaut 1, donc uniquement à travers la vitre, jamais autour du mur
const IN_PORTAL = { stencilWrite: true, stencilRef: 1, stencilFunc: THREE.EqualStencilFunc, stencilFail: THREE.KeepStencilOp, stencilZFail: THREE.KeepStencilOp, stencilZPass: THREE.KeepStencilOp } as const;

const SKY_R = 3; // rayon des sphères de ciel (m) : la caméra reste à l'intérieur, la vitre en découpe un morceau
// Lecture du panorama par direction de regard (et non par les UV du modèle) : on choisit la partie visible (a0 : cap, e0 : hauteur,
// en radians) et on élargit le champ d'un facteur f (effet grand-angle) : la texture ne fait que 1024 × 512, sans cela la vitre
// l'agrandirait ~7 fois (flou). Dans les deux panoramas, le ciel est la moitié basse de l'image (l'autre moitié est « le sol »).
const SKY_VIEW = {
  day: { a0: 4.7, e0: 0.4, f: 1.9, gain: 1.0 },
  night: { a0: 3.1, e0: -0.15, f: 2.0, gain: 2.6 }, // champ plus large : moins d'agrandissement, donc moins de flou // la texture de nuit est très sombre : on l'éclaircit
};
const SKY_VERT = /* glsl */ `uniform mat4 uToHolder; uniform vec3 uCam; varying vec3 vDir;
  void main(){ vec3 p = (uToHolder * vec4(position, 1.0)).xyz; vDir = p - uCam; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const SKY_FRAG = /* glsl */ `uniform sampler2D uMap; uniform vec2 uSize; uniform float uGain, uOp, uA0, uE0, uF, uStars, uTime; varying vec3 vDir;
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // échantillonnage bicubique (4 lectures bilinéaires) : bien plus doux que le bilinéaire quand on agrandit beaucoup
  vec4 cubic(float v){ vec4 n = vec4(1.0, 2.0, 3.0, 4.0) - v; vec4 s = n * n * n; float x = s.x, y = s.y - 4.0 * s.x, z = s.z - 4.0 * s.y + 6.0 * s.x, w = 6.0 - x - y - z; return vec4(x, y, z, w) * (1.0 / 6.0); }
  vec4 texBicubic(vec2 uv){ uv = uv * uSize - 0.5; vec2 f = fract(uv); uv -= f; vec4 xc = cubic(f.x), yc = cubic(f.y);
    vec4 c = uv.xxyy + vec2(-0.5, 1.5).xyxy; vec4 s = vec4(xc.xz + xc.yw, yc.xz + yc.yw); vec4 o = c + vec4(xc.yw, yc.yw) / s; o *= (1.0 / uSize).xxyy;
    vec4 s0 = texture2D(uMap, o.xz), s1 = texture2D(uMap, o.yz), s2 = texture2D(uMap, o.xw), s3 = texture2D(uMap, o.yw);
    float sx = s.x / (s.x + s.y), sy = s.z / (s.z + s.w); return mix(mix(s3, s2, sx), mix(s1, s0, sx), sy); }
  void main(){
    vec3 d = normalize(vDir);
    float azi = atan(d.x, -d.z), el = asin(clamp(d.y, -1.0, 1.0));
    float v0 = 0.5 + (el * uF + uE0) / 3.14159265;
    vec2 uv = vec2(0.5 + (azi * uF + uA0) / 6.2831853, clamp(v0, 0.002, 0.998));
    vec3 col = texBicubic(uv).rgb * uGain;
    // étoiles nettes (nuit) : la texture n'en a que de floues une fois agrandie ; on ajoute de petits points précis qui scintillent,
    // fixés au ciel (grille en coordonnées de la texture : 1° par case, une case sur ~30 porte une étoile)
    vec2 g = vec2(uv.x * 360.0, uv.y * 180.0), id = floor(g);
    float h = hash(id);
    vec2 jit = vec2(hash(id + 7.3), hash(id + 3.1)) - 0.5;
    float dd = length(fract(g) - 0.5 - jit * 0.6);
    float star = step(0.966, h) * (1.0 - smoothstep(0.0, 0.1 + 0.08 * hash(id + 1.7), dd)) * (0.6 + 0.4 * sin(uTime * (1.5 + 3.0 * hash(id + 5.5)) + h * 30.0));
    col += vec3(1.0, 0.97, 0.9) * star * uStars * 1.8;
    // nuit : aux pôles du panorama la projection s'étire en traînées verticales ; on fond vers le noir avant d'y arriver
    col *= mix(1.0, smoothstep(0.04, 0.16, v0) * (1.0 - smoothstep(0.84, 0.96, v0)), uStars);
    gl_FragColor = vec4(col, uOp);
    #include <colorspace_fragment>
  }`;

// Sphère de ciel : on garde la géométrie et la texture du modèle, avec un matériau qui lit la texture par direction (voir SKY_VIEW).
function SkyDome({ mode }: { mode: "day" | "night" }) {
  const { scene } = useGLTF(MODELS[mode]);
  const camera = useThree((st) => st.camera);
  const mesh = useRef<THREE.Mesh | null>(null);
  const tmp = useMemo(() => ({ inv: new THREE.Matrix4(), cam: new THREE.Vector3() }), []);
  const { holder, material } = useMemo(() => {
    const root = scene.clone(true);
    let map: THREE.Texture | null = null, found: THREE.Mesh | null = null;
    root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const src = m.material as THREE.MeshStandardMaterial; map = src.map ?? src.emissiveMap ?? map; found = m; } });
    if (map) { const t = map as THREE.Texture; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; }
    const material = new THREE.ShaderMaterial({
      vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.DoubleSide, transparent: true, depthWrite: false, toneMapped: false, fog: false, ...IN_PORTAL,
      uniforms: { uMap: { value: map }, uSize: { value: new THREE.Vector2(((map as THREE.Texture | null)?.image as { width?: number } | undefined)?.width ?? 1024, ((map as THREE.Texture | null)?.image as { height?: number } | undefined)?.height ?? 512) }, uGain: { value: SKY_VIEW[mode].gain }, uOp: { value: 1 }, uA0: { value: SKY_VIEW[mode].a0 }, uE0: { value: SKY_VIEW[mode].e0 }, uF: { value: SKY_VIEW[mode].f }, uStars: { value: mode === "night" ? 1 : 0 }, uTime: { value: 0 }, uToHolder: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() } },
    });
    root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = material; m.renderOrder = mode === "day" ? 1 : 2; m.frustumCulled = false; } });
    mesh.current = found;
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const holder = new THREE.Group();
    root.position.copy(c).multiplyScalar(-1); // centre la sphère à l'origine…
    holder.add(root);
    holder.scale.setScalar(SKY_R / (Math.max(size.x, size.y, size.z) / 2)); // …puis la ramène au rayon voulu
    return { holder, material };
  }, [scene, mode]);
  useFrame((_, dt) => {
    const n = ambience.night, w = mode === "day" ? 1 - n : n;
    material.uniforms.uOp.value = w; holder.visible = w > 0.003;
    if (!holder.visible || !mesh.current) return;
    // matrice « sphère → repère du décor » et position de la caméra dans ce repère (le ciel se lit depuis l'œil, pas depuis le centre)
    holder.updateWorldMatrix(true, true);
    tmp.inv.copy(holder.matrixWorld).invert();
    (material.uniforms.uToHolder.value as THREE.Matrix4).multiplyMatrices(tmp.inv, mesh.current.matrixWorld);
    (material.uniforms.uCam.value as THREE.Vector3).copy(tmp.cam.copy(camera.position).applyMatrix4(tmp.inv));
    // dérive lente du ciel (les nuages avancent) ; en dev, `__sky = { day: { a0, e0, f } }` pour régler la vue
    const dev = import.meta.env.DEV ? (globalThis as { __sky?: Record<string, { a0?: number; e0?: number; f?: number }> }).__sky?.[mode] : undefined;
    const u = material.uniforms;
    u.uTime.value = performance.now() * 0.001;
    if (dev) { if (dev.a0 !== undefined) u.uA0.value = dev.a0; if (dev.e0 !== undefined) u.uE0.value = dev.e0; if (dev.f !== undefined) u.uF.value = dev.f; }
    else u.uA0.value = SKY_VIEW[mode].a0 + 0.6 * Math.sin(performance.now() * 0.00006); // va-et-vient lent (période ≈ 105 s, crête ≈ 0,04 rad/s) : les nuages passent sans que le soleil ne sorte du cadre
  });
  return <primitive object={holder} />;
}

// Avion + traînée. L'avion (modèle A340) est normalisé à PLANE_LEN de long, nez vers +x. La traînée : un pool de bouffées (quads
// doux instanciés) émises derrière lui ; chacune reste là où elle est née, grossit et s'efface.
const PLANE_LEN = 0.11;
const PUFFS = 150, PUFF_LIFE = 9;
const PUFF_VERT = /* glsl */ `attribute float aAlpha; varying vec2 vUv; varying float vA; void main(){ vUv = uv; vA = aAlpha; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }`;
const PUFF_FRAG = /* glsl */ `varying vec2 vUv; varying float vA; uniform vec3 uColor; void main(){ float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(uColor, smoothstep(1.0, 0.15, d) * vA); }`;

function Sky({ tilt }: { tilt: React.RefObject<THREE.Group | null> }) {
  const { scene: planeScene } = useGLTF(MODELS.plane);
  const planeG = useRef<THREE.Group>(null);
  const puffMesh = useRef<THREE.InstancedMesh>(null);
  const air = useRef({ active: false, next: 3 + Math.random() * 3, dir: 1, x: 0, y: 0.3, speed: 0.1, emit: 0, bank: 0 });
  if (import.meta.env.DEV) (globalThis as { __air?: unknown }).__air = air.current; // dev : forcer un passage (__air.next = 0)

  const plane = useMemo(() => {
    const root = planeScene.clone(true);
    const mats: THREE.MeshBasicMaterial[] = [];
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      const src = m.material as THREE.MeshStandardMaterial;
      const mat = new THREE.MeshBasicMaterial({ map: src.map, side: THREE.DoubleSide, toneMapped: false, fog: false, ...IN_PORTAL });
      mats.push(mat); m.material = mat; m.renderOrder = 5; m.frustumCulled = false;
    });
    root.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(root), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const k = PLANE_LEN / size.x;
    const holder = new THREE.Group();
    root.position.copy(c).multiplyScalar(-1);
    holder.add(root); holder.scale.setScalar(k);
    return { holder, mats, tail: new THREE.Vector3(-size.x * 0.46 * k, size.y * 0.05 * k, 0) };
  }, [planeScene]);

  const puffs = useMemo(() => ({
    x: new Float32Array(PUFFS), y: new Float32Array(PUFFS), z: new Float32Array(PUFFS), age: new Float32Array(PUFFS).fill(1e9), size0: new Float32Array(PUFFS),
    alpha: new THREE.InstancedBufferAttribute(new Float32Array(PUFFS), 1), next: 0,
  }), []);
  const puffMat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: PUFF_VERT, fragmentShader: PUFF_FRAG, uniforms: { uColor: { value: new THREE.Color("#ffffff") } }, transparent: true, depthWrite: false, toneMapped: false, fog: false, ...IN_PORTAL }), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const tintDay = useMemo(() => new THREE.Color("#ffffff"), []), tintNight = useMemo(() => new THREE.Color("#5a6490"), []);
  const smokeDay = useMemo(() => new THREE.Color("#ffffff"), []), smokeNight = useMemo(() => new THREE.Color("#8f98c8"), []);

  useFrame((st, dt) => {
    const n = ambience.night, t = st.clock.elapsedTime;
    // incliné vers la caméra vue d'en haut ; presque droit quand on est face à la vitre (vue « regarder dehors »)
    if (tilt.current) tilt.current.rotation.x = THREE.MathUtils.lerp(-0.5, -0.14, THREE.MathUtils.smootherstep(windowView.e, 0, 1));
    const a = air.current, g = planeG.current, pm = puffMesh.current;
    if (!g || !pm) return;
    // avion : de temps en temps (toutes les 14 à 30 s, le premier au bout de 3 à 6 s), d'un bord à l'autre
    if (!a.active && t >= a.next) {
      a.active = true; a.dir = Math.random() < 0.5 ? 1 : -1; a.x = -a.dir * 1.3; a.y = 0.26 + Math.random() * 0.16; a.speed = 0.09 + Math.random() * 0.03; a.bank = (Math.random() - 0.5) * 0.1;
      g.visible = true;
    }
    if (a.active) {
      a.x += a.dir * a.speed * dt; a.y += 0.002 * dt;
      g.position.set(a.x, a.y, -0.8);
      g.rotation.set(0.16 + a.bank, a.dir > 0 ? 0.12 : Math.PI - 0.12, 0.04 * a.dir); // un peu de dessus, nez légèrement relevé
      if (Math.abs(a.x) > 1.4) { a.active = false; g.visible = false; a.next = t + 14 + Math.random() * 16; }
      // émission de fumée derrière l'avion (≈ 24 bouffées / s)
      a.emit += dt * 24;
      while (a.emit >= 1) {
        a.emit -= 1;
        const i = puffs.next; puffs.next = (puffs.next + 1) % PUFFS;
        puffs.x[i] = a.x - a.dir * PLANE_LEN * 0.46 + (Math.random() - 0.5) * 0.002; puffs.y[i] = a.y + 0.002 + (Math.random() - 0.5) * 0.004; puffs.z[i] = -0.8 + (Math.random() - 0.5) * 0.004;
        puffs.age[i] = 0; puffs.size0[i] = 0.003 + Math.random() * 0.002;
      }
    }
    // teinte jour / nuit de l'avion et de la fumée
    for (const m of plane.mats) m.color.copy(tintDay).lerp(tintNight, n);
    (puffMat.uniforms.uColor.value as THREE.Color).copy(smokeDay).lerp(smokeNight, n);
    // bouffées : vieillissent, grossissent, s'effacent
    for (let i = 0; i < PUFFS; i++) {
      if (puffs.age[i] > PUFF_LIFE) { dummy.scale.setScalar(0); puffs.alpha.setX(i, 0); }
      else {
        puffs.age[i] += dt;
        const u = puffs.age[i] / PUFF_LIFE;
        dummy.position.set(puffs.x[i], puffs.y[i] + u * 0.01, puffs.z[i]);
        dummy.scale.setScalar(puffs.size0[i] + 0.017 * Math.pow(u, 0.6));
        puffs.alpha.setX(i, 0.36 * Math.pow(1 - u, 1.5) * Math.min(1, puffs.age[i] * 5));
      }
      dummy.updateMatrix(); pm.setMatrixAt(i, dummy.matrix);
    }
    pm.instanceMatrix.needsUpdate = true; puffs.alpha.needsUpdate = true;
  });

  return (
    <group>
      <group position={[0, 0.25, -0.2]}>
        <SkyDome mode="day" />
        <SkyDome mode="night" />
      </group>
      <instancedMesh ref={puffMesh} args={[undefined, puffMat, PUFFS]} frustumCulled={false} renderOrder={4}>
        <planeGeometry args={[1, 1]}><primitive object={puffs.alpha} attach="attributes-aAlpha" /></planeGeometry>
      </instancedMesh>
      <group ref={planeG} visible={false}><primitive object={plane.holder} /></group>
    </group>
  );
}
Object.values(MODELS).forEach((u) => useGLTF.preload(u));

const Box = ({ p, s, mat, shadow = false }: { p: [number, number, number]; s: [number, number, number]; mat: THREE.Material; shadow?: boolean }) => (
  <mesh position={p} castShadow={shadow} receiveShadow material={mat}>
    <boxGeometry args={s} />
  </mesh>
);

// repère local : x = largeur du mur, y = vers le haut, z = vers l'intérieur de la pièce (la table) ; le paysage est en z < 0
export function WindowWall() {
  const { front, back, h, t, y0 } = WALL;
  const tilt = useRef<THREE.Group>(null);
  // mur : une lueur propre le jour (sinon il tire sur le gris), éteinte la nuit
  const wall = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f2eee6", emissive: "#e9e3d6", emissiveIntensity: 0.22, roughness: 0.9, metalness: 0, envMapIntensity: 0.4 }), []);
  const frame = useMemo(() => new THREE.MeshStandardMaterial({ color: "#f6f3ec", roughness: 0.55, metalness: 0, envMapIntensity: 0.5 }), []);
  useFrame(() => { wall.emissiveIntensity = 0.22 * (1 - 0.9 * ambience.night); });
  const tap = useTap((e) => {
    if (deskCursor.grabbed || windowView.open) return;
    e.stopPropagation();
    window.dispatchEvent(new Event(OPEN_WINDOW));
  });
  const top = WIN.cy + WIN.h / 2, bot = WIN.cy - WIN.h / 2;
  const lenF = front - WIN.w / 2, lenB = back - WIN.w / 2; // longueurs des deux pans de mur de chaque côté de la fenêtre
  return (
    <group
      name="window-wall"
      {...tap}
      onPointerOver={(e) => { if (deskCursor.grabbed || windowView.open) return; e.stopPropagation(); document.body.style.cursor = "pointer"; }}
      onPointerOut={() => { if (!deskCursor.grabbed) document.body.style.cursor = ""; }}
    >
      {/* mur : quatre blocs autour de l'ouverture */}
      <Box mat={wall} p={[-(WIN.w / 2 + lenF / 2), (h + y0) / 2, 0]} s={[lenF, h - y0, t]} />
      <Box mat={wall} p={[WIN.w / 2 + lenB / 2, (h + y0) / 2, 0]} s={[lenB, h - y0, t]} />
      <Box mat={wall} p={[0, (bot + y0) / 2, 0]} s={[WIN.w, bot - y0, t]} />
      <Box mat={wall} p={[0, (h + top) / 2, 0]} s={[WIN.w, h - top, t]} />
      {/* cadre, croisillons, rebord */}
      <Box mat={frame} p={[0, top - FRAME / 2, 0.004]} s={[WIN.w + FRAME, FRAME, t + 0.008]} />
      <Box mat={frame} p={[0, bot + FRAME / 2, 0.004]} s={[WIN.w + FRAME, FRAME, t + 0.008]} />
      <Box mat={frame} p={[-WIN.w / 2 + FRAME / 2, WIN.cy, 0.004]} s={[FRAME, WIN.h, t + 0.008]} />
      <Box mat={frame} p={[WIN.w / 2 - FRAME / 2, WIN.cy, 0.004]} s={[FRAME, WIN.h, t + 0.008]} />
      <Box mat={frame} p={[0, WIN.cy, 0]} s={[0.008, WIN.h, 0.012]} />
      <Box mat={frame} p={[0, WIN.cy + 0.02, 0]} s={[WIN.w, 0.008, 0.012]} />
      <Box mat={frame} shadow p={[0, bot - 0.004, t / 2 + 0.016]} s={[WIN.w + 0.07, 0.012, 0.06]} />
      {/* vitre : léger reflet */}
      <mesh position={[0, WIN.cy, 0.002]}>
        <planeGeometry args={[WIN.w, WIN.h]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.05} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[-0.05, WIN.cy, 0.003]} rotation={[0, 0, 0.5]}>
        <planeGeometry args={[0.022, 0.5]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.03} depthWrite={false} toneMapped={false} fog={false} />
      </mesh>
      <mesh position={[0, WIN.cy, -t / 2 + 0.002]} renderOrder={-1}>
        <planeGeometry args={[WIN.w - FRAME, WIN.h - FRAME]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} stencilWrite stencilRef={1} stencilFunc={THREE.AlwaysStencilFunc} stencilZPass={THREE.ReplaceStencilOp} />
      </mesh>
      {/* le paysage est incliné vers la caméra (on regarde d'en haut : sans cela, la vitre ne montrerait que le sol) */}
      <group ref={tilt} position={[0, WIN.cy, -t / 2 - 0.004]} rotation={[-0.5, 0, 0]}>
        <group position={[0, -0.2, 0]}><Sky tilt={tilt} /></group>
      </group>
    </group>
  );
}

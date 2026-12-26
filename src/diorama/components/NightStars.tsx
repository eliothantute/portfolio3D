import { useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { ambience } from "@/src/diorama/lib/ambience";
import { LITE } from "@/src/diorama/lib/device";

/**
 * Ciel de la nuit de l'intro : un dôme d'étoiles lointaines qui scintillent, et de temps en temps une étoile filante.
 * Tout est dans la scène existante (aucun 2e contexte WebGL), sous forme de deux nuages de points :
 * - le dôme (rayon 8 m, la caméra voit jusqu'à 10 m) suit la caméra en position : les étoiles sont à l'infini, sans
 *   parallaxe, comme un vrai ciel. Elles ne s'écrivent pas dans la profondeur : la table et les objets passent devant ;
 * - l'étoile filante est une traînée de points qui s'amenuisent (tête brillante, queue qui s'efface), lancée vers le
 *   haut du champ de la caméra.
 * Les étoiles apparaissent en fondu avec la nuit (ambience.night) et disparaissent le jour : rien n'est dessiné de jour.
 * Les plus brillantes dépassent 1 en luminosité : le Bloom de la scène leur ajoute un léger halo.
 * Mouvement réduit demandé : étoiles fixes, pas d'étoile filante.
 */
const R = 8;
// le champ de la caméra ne couvre qu'une petite part du ciel, et la table en cache une autre : il faut beaucoup d'étoiles
const N_STARS = LITE ? 9000 : 9000; // aussi dense que le ciel de la fenêtre : raccord invisible entre la vitre et le fond
const N_METEORS = 3; // étoiles filantes possibles en même temps
const N_TRAIL = 44;

const STAR_VERT = /* glsl */ `
  attribute float aSize; attribute float aPhase; attribute float aSpeed; attribute float aAmp; attribute float aBase; attribute vec3 aTint;
  uniform float uTime; uniform float uNight; uniform float uPx;
  varying float vA; varying vec3 vC;
  void main() {
    // deux oscillations d'allures différentes : un scintillement irrégulier, pas un clignotement régulier
    float v = 0.6 * sin(uTime * aSpeed + aPhase) + 0.4 * sin(uTime * aSpeed * 2.7 + aPhase * 1.3);
    vA = aBase * (1.0 - aAmp * (0.5 + 0.5 * v)) * uNight;
    vC = aTint;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * uPx;
  }
`;
const STAR_FRAG = /* glsl */ `
  varying float vA; varying vec3 vC;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(vC, vA * smoothstep(0.5, 0.0, d));
  }
`;
const TRAIL_VERT = /* glsl */ `
  attribute float aT; // 0 = tête, 1 = bout de la queue
  uniform float uEnv; uniform float uPx;
  varying float vA;
  void main() {
    vA = pow(1.0 - aT, 1.6) * uEnv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = mix(4.2, 1.4, aT) * uPx;
  }
`;
const TRAIL_FRAG = /* glsl */ `
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    gl_FragColor = vec4(vec3(0.82, 0.9, 1.0) * 1.3, vA * smoothstep(0.5, 0.0, d));
  }
`;

const TINTS = [new THREE.Color("#cddeff"), new THREE.Color("#ffffff"), new THREE.Color("#ffeed6")]; // blanc bleuté, blanc, blanc chaud
const rand = (a: number, b: number) => a + Math.random() * (b - a);

export function NightStars() {
  const group = useRef<THREE.Group>(null);
  const dpr = useThree((s) => s.viewport.dpr);
  const reduced = useMemo(() => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches, []);

  const starGeo = useMemo(() => {
    const pos = new Float32Array(N_STARS * 3);
    const size = new Float32Array(N_STARS), phase = new Float32Array(N_STARS), speed = new Float32Array(N_STARS), amp = new Float32Array(N_STARS), base = new Float32Array(N_STARS);
    const tint = new Float32Array(N_STARS * 3);
    const v = new THREE.Vector3();
    for (let i = 0; i < N_STARS; i++) {
      // direction au hasard sur la sphère, en gardant le ciel et un peu sous l'horizon (la table cache le reste)
      do v.set(rand(-1, 1), rand(-1, 1), rand(-1, 1)); while (v.lengthSq() > 1 || v.lengthSq() < 0.01 || v.y / Math.sqrt(v.lengthSq()) < -0.25);
      v.normalize().multiplyScalar(R);
      pos.set([v.x, v.y, v.z], i * 3);
      const k = Math.pow(Math.random(), 3.2); // surtout de petites étoiles faibles ; quelques-unes brillantes
      size[i] = (LITE ? 2.1 : 1.6) + k * 2.8;
      base[i] = 0.4 + k * 0.6 + Math.random() * 0.15;
      amp[i] = Math.random() < 0.78 ? rand(0.55, 0.98) : rand(0.15, 0.35); // la plupart scintillent franchement (jusqu'à presque s'éteindre)
      speed[i] = rand(1.2, 5.2);
      phase[i] = rand(0, Math.PI * 2);
      const c = TINTS[Math.random() < 0.55 ? 1 : Math.random() < 0.55 ? 0 : 2];
      const boost = k > 0.55 ? 1 + (k - 0.55) * 2.4 : 1; // les brillantes dépassent 1 : léger halo par le Bloom
      tint.set([c.r * boost, c.g * boost, c.b * boost], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    g.setAttribute("aSpeed", new THREE.BufferAttribute(speed, 1));
    g.setAttribute("aAmp", new THREE.BufferAttribute(amp, 1));
    g.setAttribute("aBase", new THREE.BufferAttribute(base, 1));
    g.setAttribute("aTint", new THREE.BufferAttribute(tint, 3));
    return g;
  }, []);

  const starMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: STAR_VERT,
        fragmentShader: STAR_FRAG,
        uniforms: { uTime: { value: 0 }, uNight: { value: 0 }, uPx: { value: 1 } },
        transparent: true,
        depthWrite: false, // les objets de la scène passent devant (test de profondeur gardé)
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    []
  );

  // pool d'étoiles filantes : chacune a sa traînée et son matériau (son enveloppe de luminosité lui est propre)
  const meteors = useMemo(
    () =>
      Array.from({ length: N_METEORS }, () => {
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(N_TRAIL * 3), 3));
        geo.setAttribute("aT", new THREE.BufferAttribute(Float32Array.from({ length: N_TRAIL }, (_, i) => i / (N_TRAIL - 1)), 1));
        const mat = new THREE.ShaderMaterial({
          vertexShader: TRAIL_VERT,
          fragmentShader: TRAIL_FRAG,
          uniforms: { uEnv: { value: 0 }, uPx: { value: 1 } },
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        });
        return { geo, mat, st: { next: 0, active: false, age: 0, life: 1, s: new THREE.Vector3(), v: new THREE.Vector3(), speed: 5, len: 1 } };
      }),
    []
  );
  const tmp = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(), ndc: new THREE.Vector3() }), []);

  useFrame(({ camera, clock }, dt) => {
    const g = group.current;
    if (!g) return;
    const night = ambience.night;
    g.visible = night > 0.02;
    if (!g.visible) return;
    g.position.copy(camera.position); // le ciel suit la caméra : à l'infini, sans parallaxe
    const t = reduced ? 0 : clock.elapsedTime;
    g.rotation.y = t * 0.002; // rotation de la Terre, quasi imperceptible
    starMat.uniforms.uTime.value = t;
    starMat.uniforms.uNight.value = night * night; // les étoiles ne se montrent qu'à la nuit bien installée
    starMat.uniforms.uPx.value = dpr;
    meteors.forEach((me) => (me.mat.uniforms.uPx.value = dpr));

    // ——— étoiles filantes : plusieurs, qui se croisent par moments ———
    const now = clock.elapsedTime;
    meteors.forEach((me, idx) => {
      const st = me.st;
      if (reduced || night < 0.8) {
        st.active = false;
        me.mat.uniforms.uEnv.value = 0;
        return;
      }
      if (!st.active) {
        me.mat.uniforms.uEnv.value = 0;
        if (st.next === 0) st.next = now + rand(1.2, 3) + idx * 1.7; // les premières vite, décalées : le ciel est vivant tout de suite
        if (now >= st.next) {
          // point de départ : une direction dans le haut du champ de la caméra (repère monde, relatif à la caméra)
          tmp.ndc.set(rand(-0.8, 0.8), rand(0.05, 0.8), 0.5).unproject(camera).sub(camera.position).normalize();
          st.s.copy(tmp.ndc).multiplyScalar(R);
          camera.matrixWorld.extractBasis(tmp.right, tmp.up, tmp.a);
          const ang = rand(0.3, 0.75), dir = Math.random() < 0.5 ? 1 : -1; // 17° à 43° sous l'horizontale
          st.v.copy(tmp.right).multiplyScalar(dir * Math.cos(ang)).addScaledVector(tmp.up, -Math.sin(ang)).normalize();
          st.speed = rand(4.2, 7);
          st.len = rand(0.7, 1.3);
          st.life = rand(0.7, 1.2);
          st.age = 0;
          st.active = true;
          st.next = now + rand(3, 8); // une nouvelle toutes les quelques secondes par météore (≈ une toutes les 2 s en tout)
        }
        return;
      }
      st.age += dt;
      if (st.age >= st.life) {
        st.active = false;
        me.mat.uniforms.uEnv.value = 0;
        return;
      }
      const k = st.age / st.life;
      me.mat.uniforms.uEnv.value = Math.pow(Math.sin(Math.PI * k), 0.7) * night; // apparaît et s'éteint en douceur
      const tail = st.len * (0.35 + 0.65 * Math.min(1, k * 3));
      const attr = me.geo.getAttribute("position") as THREE.BufferAttribute;
      tmp.a.copy(st.s).addScaledVector(st.v, st.speed * st.age); // tête
      for (let i = 0; i < N_TRAIL; i++) {
        tmp.b.copy(tmp.a).addScaledVector(st.v, -(i / (N_TRAIL - 1)) * tail);
        tmp.b.setLength(R); // la traînée reste sur le dôme
        attr.setXYZ(i, tmp.b.x, tmp.b.y, tmp.b.z);
      }
      attr.needsUpdate = true;
    });
  });

  return (
    <group ref={group} visible={false}>
      <points geometry={starGeo} material={starMat} frustumCulled={false} renderOrder={-100} />
      {meteors.map((me, i) => (
        <points key={i} geometry={me.geo} material={me.mat} frustumCulled={false} renderOrder={-99} />
      ))}
    </group>
  );
}

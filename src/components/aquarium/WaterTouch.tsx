import React, { useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { OBJECT_LAYER, TANK } from './aquariumConfig';

// « Toucher l'eau » : le même effet liquide que les images du site Elora
// (Elora-sitev3/components/services/liquidEffect.ts), appliqué à la scène 3D entière.
//
// 1. Simulation d'ondes sur le GPU : une grille de hauteurs d'eau (texture flottante) est mise à jour
//    à chaque pas avec l'équation des ondes (chaque point tire ses voisins vers lui, l'énergie se
//    propage puis s'amortit). Le passage du pointeur y « pousse » l'eau le long de son trajet.
// 2. Rendu : la scène est dessinée normalement, puis l'image affichée est copiée dans une texture
//    et redessinée en la décalant selon la pente des vagues (réfraction), avec un léger dédoublement
//    des couleurs et un reflet sur les crêtes.
// 3. Seule l'eau ondule : un « masque » (la silhouette blanche de la statue, des poissons et des billes,
//    calque OBJECT_LAYER) est dessiné à demi-résolution ; là où il est blanc, l'image reste intacte.
//    Rien non plus au-dessus de la ligne d'eau. Quand l'eau redevient calme, plus aucun coût.

/** Réglages identiques à ceux d'Elora (config_elora_home.json), chroma un peu adouci. */
// Effet volontairement discret : déformation et irisation réduites, ondes qui s'éteignent plus vite
// (l'eau redevient plate plus tôt, donc la passe d'effet saute plus de pixels et s'arrête plus tôt).
const FX = {
  intensity: 0.6, // force de la déformation (était 1)
  decay: 7, // amortissement des ondes (était 5)
  radius: 0.4, // taille de la zone touchée (était 0.5)
  chroma: 0.4, // irisation rouge/bleu sur les bords des vagues (était 0.8)
  force: 1,
  speed: 0.35,
  smooth: 0.3,
  shine: 0.4, // reflet sur les crêtes (était 0.6)
};
const SIM_WIDTH = 476;
const CALM_AFTER = 3; // secondes sans mouvement avant de couper l'effet (était 6)

const QUAD_VERTEX = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

// Pas de simulation (port direct du shader Elora). z = hauteur, w = vitesse verticale.
const SIM_FRAGMENT = `
  uniform sampler2D F;
  uniform vec2 px, m0, m1;
  uniform float aspect, radius, force, damp, c2, smth, act;
  varying vec2 vUv;
  float segd(vec2 p, vec2 a, vec2 b) {
    vec2 pa = p - a, ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-9), 0.0, 1.0);
    return length(pa - ba * h);
  }
  void main() {
    vec2 uv = vUv;
    vec4 c = texture2D(F, uv);
    float n = texture2D(F, uv + vec2(0.0, -px.y)).z;
    float s = texture2D(F, uv + vec2(0.0, px.y)).z;
    float e = texture2D(F, uv + vec2(px.x, 0.0)).z;
    float w = texture2D(F, uv + vec2(-px.x, 0.0)).z;
    float h = c.z, vel = c.w;
    float nb = n + s + e + w;
    vel = (vel + (nb - 4.0 * h) * c2) * damp; // équation des ondes
    h += vel;
    h = mix(h, nb * 0.25, smth * 0.5); // lissage
    h *= 0.999;
    vec2 sc = vec2(aspect, 1.0);
    float dd = segd(uv * sc, m0 * sc, m1 * sc) / radius;
    float wg = exp(-dd * dd) * act;
    h += wg * length((m1 - m0) * sc) * force * 6.0; // le pointeur pousse l'eau sur son trajet
    gl_FragColor = vec4(0.0, 0.0, h, vel);
  }
`;

// Rendu final : l'image de la scène décalée par la pente des vagues, sous la ligne d'eau seulement.
const RENDER_FRAGMENT = `
  uniform sampler2D F, I, M;
  uniform vec2 px;
  uniform float intensity, chroma, shine, waterline;
  varying vec2 vUv;
  void main() {
    vec2 uv = vUv;
    // « discard » = on ne dessine pas ce pixel : l'image de la scène, déjà à l'écran, reste telle quelle.
    // On saute ainsi tout le calcul là où il n'y a rien à changer (souvent la majorité de l'écran).
    if (uv.y > waterline + 0.002) discard; // au-dessus de l'eau
    // M = silhouette des objets (1 sur la statue / les poissons / les billes)
    float solid = texture2D(M, uv).r;
    if (solid > 0.99) discard;
    float hE = texture2D(F, uv + vec2(px.x, 0.0)).z, hW = texture2D(F, uv - vec2(px.x, 0.0)).z;
    float hS = texture2D(F, uv + vec2(0.0, px.y)).z, hN = texture2D(F, uv - vec2(0.0, px.y)).z;
    vec2 g = vec2(hE - hW, hS - hN);
    if (length(g) * intensity < 2e-4) discard; // eau plate ici : l'écart serait invisible (< 1/255)
    vec3 original = texture2D(I, uv).rgb;
    // 1 sous la ligne d'eau, 0 au-dessus (fondu de quelques pixels)
    float water = (1.0 - smoothstep(waterline - 0.012, waterline + 0.002, uv.y)) * (1.0 - solid);
    vec2 d = g * intensity * 0.3 * water;
    float k = chroma * 0.12;
    float r = texture2D(I, clamp(uv - d * (1.0 + k), 0.0, 1.0)).r;
    float gr = texture2D(I, clamp(uv - d, 0.0, 1.0)).g;
    float b = texture2D(I, clamp(uv - d * (1.0 - k), 0.0, 1.0)).b;
    vec3 col = vec3(r, gr, b);
    // Ne jamais « aspirer » un pixel de statue ou de poisson dans l'eau : on garde l'image d'origine
    col = mix(col, original, texture2D(M, clamp(uv - d, 0.0, 1.0)).r);
    vec3 N = normalize(vec3(-g * intensity * 3.0, 1.0));
    // La lumière vient d'en haut à gauche (comme le halo) : chaque crête s'éclaire d'un côté
    // et s'assombrit de l'autre. C'est ce qui rend les ondes visibles même sur un fond uni.
    vec3 L = normalize(vec3(-0.45, 0.55, 0.7));
    float slope = dot(-g * intensity, normalize(L.xy));
    col *= 1.0 + clamp(slope * 7.0, -0.22, 0.3) * water;
    float sp = pow(max(dot(N, L), 0.0), 24.0);
    col += sp * shine * 0.5 * water;
    gl_FragColor = vec4(col, 1.0);
  }
`;

export const WaterTouch: React.FC<{ enabled: boolean }> = ({ enabled }) => {
  const { gl, scene, camera, size } = useThree();
  // La résolution peut changer en cours de route (résolution adaptative) : les textures de copie suivent
  const dpr = useThree((state) => state.viewport.dpr);

  // Grille de simulation : deux textures flottantes qu'on alterne (« ping-pong »),
  // car un shader ne peut pas lire et écrire la même texture en même temps.
  const simHeight = Math.max(8, Math.round(SIM_WIDTH / (size.width / size.height)));
  const targets = useMemo(() => {
    const make = () =>
      new THREE.WebGLRenderTarget(SIM_WIDTH, simHeight, {
        type: THREE.HalfFloatType,
        format: THREE.RGBAFormat,
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        depthBuffer: false,
      });
    return { a: make(), b: make() };
  }, [simHeight]);

  // Masque des objets solides, à demi-résolution (suffisant pour une silhouette)
  const mask = useMemo(() => {
    // Quart de résolution : une silhouette floue suffit pour protéger la statue et les poissons
    const v = gl.getDrawingBufferSize(new THREE.Vector2());
    const target = new THREE.WebGLRenderTarget(Math.max(1, v.x >> 2), Math.max(1, v.y >> 2), {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const material = new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, side: THREE.DoubleSide });
    return { target, material };
  }, [gl, size.width, size.height, dpr]);
  useEffect(
    () => () => {
      mask.target.dispose();
      mask.material.dispose();
    },
    [mask]
  );
  const clearColor = useMemo(() => new THREE.Color(), []);

  // Copie de l'image affichée (mêmes couleurs que l'écran)
  const frame = useMemo(() => {
    const v = gl.getDrawingBufferSize(new THREE.Vector2());
    const texture = new THREE.FramebufferTexture(v.x, v.y);
    texture.minFilter = THREE.LinearFilter;
    texture.magFilter = THREE.LinearFilter;
    return texture;
  }, [gl, size.width, size.height, dpr]);

  const quad = useMemo(() => {
    const geometry = new THREE.PlaneGeometry(2, 2);
    const simMaterial = new THREE.ShaderMaterial({
      uniforms: {
        F: { value: null },
        px: { value: new THREE.Vector2() },
        m0: { value: new THREE.Vector2() },
        m1: { value: new THREE.Vector2() },
        aspect: { value: 1 },
        radius: { value: FX.radius * 0.06 },
        force: { value: FX.force },
        damp: { value: Math.exp((-FX.decay * 0.2) / 120) },
        c2: { value: FX.speed },
        smth: { value: FX.smooth },
        act: { value: 0 },
      },
      vertexShader: QUAD_VERTEX,
      fragmentShader: SIM_FRAGMENT,
      depthTest: false,
      depthWrite: false,
    });
    const renderMaterial = new THREE.ShaderMaterial({
      uniforms: {
        F: { value: null },
        I: { value: null },
        px: { value: new THREE.Vector2() },
        intensity: { value: FX.intensity },
        chroma: { value: FX.chroma },
        shine: { value: FX.shine },
        waterline: { value: 0.8 },
        M: { value: null },
      },
      vertexShader: QUAD_VERTEX,
      fragmentShader: RENDER_FRAGMENT,
      depthTest: false,
      depthWrite: false,
      toneMapped: false,
    });
    const mesh = new THREE.Mesh(geometry, simMaterial);
    mesh.frustumCulled = false;
    const quadScene = new THREE.Scene();
    quadScene.add(mesh);
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    return { geometry, simMaterial, renderMaterial, mesh, quadScene, quadCamera };
  }, []);

  useEffect(
    () => () => {
      targets.a.dispose();
      targets.b.dispose();
    },
    [targets]
  );
  useEffect(() => () => frame.dispose(), [frame]);
  useEffect(
    () => () => {
      quad.geometry.dispose();
      quad.simMaterial.dispose();
      quad.renderMaterial.dispose();
    },
    [quad]
  );

  // Pointeur, en coordonnées de texture (0..1, origine en bas à gauche)
  const pointer = useRef({ x: 0.5, y: 0.5, prevX: 0.5, prevY: 0.5, inside: false, lastMove: -100 });
  const clock = useRef(0);
  useEffect(() => {
    if (!enabled) return;
    const el = gl.domElement;
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = 1 - (e.clientY - r.top) / r.height;
      const p = pointer.current;
      if (!p.inside) {
        p.prevX = x;
        p.prevY = y;
      }
      p.x = x;
      p.y = y;
      p.inside = true;
      p.lastMove = clock.current;
    };
    const onLeave = () => {
      pointer.current.inside = false;
    };
    el.addEventListener('pointermove', onMove, { passive: true });
    el.addEventListener('pointerleave', onLeave);
    return () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerleave', onLeave);
    };
  }, [enabled, gl]);

  const step = useRef({ acc: 0 });
  const waterlinePoint = useMemo(() => new THREE.Vector3(), []);
  const ping = useRef({ read: targets.a, write: targets.b });
  useEffect(() => {
    ping.current = { read: targets.a, write: targets.b };
  }, [targets]);

  /** Un pas de simulation à 60 Hz (deux sous-pas, comme sur Elora). */
  const simulate = () => {
    const p = pointer.current;
    let vx = p.x - p.prevX;
    let vy = p.y - p.prevY;
    const length = Math.hypot(vx, vy);
    if (length > 0.08) {
      vx *= 0.08 / length;
      vy *= 0.08 / length;
    }
    const active = p.inside && length > 1e-5 ? 1 : 0;
    const u = quad.simMaterial.uniforms;
    u.px.value.set(1 / SIM_WIDTH, 1 / simHeight);
    u.aspect.value = size.width / size.height;
    u.m0.value.set(p.prevX, p.prevY);
    u.m1.value.set(p.prevX + vx, p.prevY + vy);
    quad.mesh.material = quad.simMaterial;
    for (let i = 0; i < 2; i++) {
      u.F.value = ping.current.read.texture;
      u.act.value = i === 0 ? active : 0;
      gl.setRenderTarget(ping.current.write);
      gl.render(quad.quadScene, quad.quadCamera);
      ping.current = { read: ping.current.write, write: ping.current.read };
    }
    p.prevX = p.x;
    p.prevY = p.y;
  };

  /** Silhouette blanche des objets solides sur fond noir, dans le masque. */
  const renderMask = () => {
    const background = scene.background;
    const fog = scene.fog;
    const alpha = gl.getClearAlpha();
    gl.getClearColor(clearColor);
    const shadowAutoUpdate = gl.shadowMap.autoUpdate;
    scene.background = null;
    scene.fog = null;
    scene.overrideMaterial = mask.material;
    gl.shadowMap.autoUpdate = false; // les ombres ont déjà été calculées pour cette image
    camera.layers.set(OBJECT_LAYER);
    gl.setClearColor(0x000000, 1);
    gl.setRenderTarget(mask.target);
    gl.clear();
    gl.render(scene, camera);
    camera.layers.set(0);
    gl.setClearColor(clearColor, alpha);
    gl.shadowMap.autoUpdate = shadowAutoUpdate;
    scene.overrideMaterial = null;
    scene.background = background;
    scene.fog = fog;
  };

  const frameCount = useRef(0);
  const maskFrame = useRef(-10);

  // Priorité 1 : ce composant prend en charge le rendu de la scène (R3F ne le fait plus lui-même)
  useFrame((_, delta) => {
    clock.current += delta;
    frameCount.current += 1;
    // Ombres « figées » : seule la statue (immobile) projette une ombre, et la lumière ne bouge pas.
    // On calcule l'ombre au démarrage (et quand la statue apparaît, voir MarbleBust), puis on la réutilise.
    // Un rafraîchissement toutes les 300 images (≈ 5 s) sert de filet de sécurité, pour un coût négligeable.
    gl.shadowMap.autoUpdate = false;
    if (frameCount.current <= 2 || frameCount.current % 300 === 0) gl.shadowMap.needsUpdate = true;
    gl.setRenderTarget(null);
    gl.render(scene, camera);

    const calm = clock.current - pointer.current.lastMove > CALM_AFTER;
    if (!enabled || calm) return;

    // 1. Copie de l'image affichée
    gl.copyFramebufferToTexture(frame);

    // 2. Simulation à pas fixe (60 Hz), quel que soit le taux de rafraîchissement
    step.current.acc += Math.min(0.1, delta);
    let n = 0;
    while (step.current.acc >= 1 / 60 && n < 4) {
      simulate();
      step.current.acc -= 1 / 60;
      n++;
    }

    // 3. Silhouette des objets (statue, poissons, billes), une image sur deux : eux ne seront pas déformés
    if (frameCount.current - maskFrame.current >= 2) {
      renderMask();
      maskFrame.current = frameCount.current;
    }

    // 4. Hauteur de la ligne d'eau à l'écran (la vitre avant), pour limiter l'effet à l'eau
    waterlinePoint.set(camera.position.x, TANK.surfaceY, TANK.maxZ + 0.3).project(camera);

    // 5. Image finale déformée par les vagues, sauf sur les objets
    const r = quad.renderMaterial.uniforms;
    r.F.value = ping.current.read.texture;
    r.I.value = frame;
    r.M.value = mask.target.texture;
    r.px.value.set(1 / SIM_WIDTH, 1 / simHeight);
    r.waterline.value = waterlinePoint.y * 0.5 + 0.5;
    quad.mesh.material = quad.renderMaterial;
    gl.setRenderTarget(null);
    const autoClear = gl.autoClear;
    gl.autoClear = false;
    gl.render(quad.quadScene, quad.quadCamera);
    gl.autoClear = autoClear;
  }, 1);

  return null;
};

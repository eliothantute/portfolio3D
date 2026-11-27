import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Language } from '../types';

const MORPH_SPEED = 0.012;

const fit = (pts: THREE.Vector3[], size: number) => {
  const box = new THREE.Box3().setFromPoints(pts);
  const dims = box.getSize(new THREE.Vector3());
  const scale = size / (Math.max(dims.x, dims.y, dims.z) || 1);
  const centre = box.getCenter(new THREE.Vector3());
  return pts.map((p) => p.sub(centre).multiplyScalar(scale));
};

const torusKnot = (n: number) => {
  const geo = new THREE.TorusKnotGeometry(10, 3, 200, 16, 2, 3);
  const pos = geo.attributes.position;
  const pts = Array.from({ length: n }, (_, i) => new THREE.Vector3().fromBufferAttribute(pos, i % pos.count));
  geo.dispose();
  return fit(pts, 50);
};

const halvorsen = (n: number) => {
  const pts: THREE.Vector3[] = [];
  let x = 0.1, y = 0, z = 0;
  const a = 1.89, dt = 0.005;
  for (let i = 0; pts.length < n && i < n * 25; i++) {
    const dx = -a * x - 4 * y - 4 * z - y * y;
    const dy = -a * y - 4 * z - 4 * x - z * z;
    const dz = -a * z - 4 * x - 4 * y - x * x;
    x += dx * dt; y += dy * dt; z += dz * dt;
    if (i > 200 && i % 25 === 0) pts.push(new THREE.Vector3(x, y, z));
  }
  while (pts.length < n) pts.push(pts[Math.floor(Math.random() * pts.length)].clone());
  return fit(pts, 60);
};

const doubleHelix = (n: number) =>
  fit(
    Array.from({ length: n }, (_, i) => {
      const angle = (i / n) * Math.PI * 10;
      const r = 15 + (i % 2 ? -5 : 5);
      return new THREE.Vector3(Math.cos(angle) * r, (i / n) * 40 - 20, Math.sin(angle) * r);
    }),
    60,
  );

const deJong = (n: number) => {
  let x = 0.1, y = 0.1;
  return fit(
    Array.from({ length: n }, () => {
      const xn = Math.sin(1.4 * y) - Math.cos(-2.3 * x);
      y = Math.sin(2.4 * x) - Math.cos(-2.1 * y);
      x = xn;
      return new THREE.Vector3(x, y, Math.sin(x * y * 0.5));
    }),
    55,
  );
};

const SHAPES = [
  { name: 'Torus Knot', build: torusKnot },
  { name: 'Halvorsen', build: halvorsen },
  { name: 'Double Helix', build: doubleHelix },
  { name: 'De Jong', build: deJong },
];

const DRIFT = /* glsl */ `
  float t = time * 0.25 * random.z;
  float ax = t + random.y;
  float ay = t * 0.75 + random.x;
  float amp = (0.6 + sin(random.x + t * 0.6) * 0.3) * random.z;
  p.x += sin(ax + p.y * 0.06 + random.x * 0.1) * amp;
  p.y += cos(ay + p.z * 0.06 + random.y * 0.1) * amp;
  p.z += sin(ax * 0.85 + p.x * 0.06 + random.z * 0.1) * amp;
`;

const PARTICLE_VERT = /* glsl */ `
  uniform float time;
  attribute float size;
  attribute vec3 random;
  void main() {
    vec3 p = position;
    ${DRIFT}
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = size * (0.9 + 0.1 * sin(time * 1.15 + random.y)) * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }`;

// Plain ink dots (black on the light theme, white on the dark one), no glow or background.
const PARTICLE_FRAG = /* glsl */ `
  uniform vec3 ink;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.25, d) * 0.9;
    if (a < 0.02) discard;
    gl_FragColor = vec4(ink, a);
  }`;

const isDark = () => document.documentElement.classList.contains('dark');

export const MorphingShapes: React.FC<{ lang: Language }> = ({ lang }) => {
  const fr = lang === 'fr';
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const morphRef = useRef<() => void>(() => {});
  const [shape, setShape] = useState(0);

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;

    const mobile = window.innerWidth < 768;
    const PC = mobile ? 5000 : 15000;
    const { width, height } = container.getBoundingClientRect();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 2500);
    camera.position.set(0, 0, 80);
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
    renderer.setSize(width, height, false);
    renderer.setClearColor(0x000000, 0);

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.5;

    // Particles
    const pGeo = new THREE.BufferGeometry();
    const pPos = new Float32Array(PC * 3);
    const pSize = new Float32Array(PC);
    const pRnd = new Float32Array(PC * 3);
    for (let i = 0; i < PC; i++) {
      pSize[i] = 0.45 + Math.random() * 0.6;
      pRnd.set([Math.random() * 10, Math.random() * Math.PI * 2, 0.5 + 0.5 * Math.random()], i * 3);
    }
    pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
    pGeo.setAttribute('size', new THREE.BufferAttribute(pSize, 1));
    pGeo.setAttribute('random', new THREE.BufferAttribute(pRnd, 3));
    const pMat = new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, ink: { value: new THREE.Color(isDark() ? 0xffffff : 0x000000) } },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
    });
    scene.add(new THREE.Points(pGeo, pMat));

    // Follow the day/night toggle.
    const themeObserver = new MutationObserver(() => pMat.uniforms.ink.value.set(isDark() ? 0xffffff : 0x000000));
    themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    const writeShape = (idx: number, target: Float32Array) => {
      SHAPES[idx].build(PC).forEach((p, j) => target.set([p.x, p.y, p.z], j * 3));
    };
    writeShape(0, pPos);

    let current = 0;
    let morph: { from: Float32Array; to: Float32Array; next: number; prog: number } | null = null;
    morphRef.current = () => {
      if (morph) return;
      const next = (current + 1) % SHAPES.length;
      const to = new Float32Array(PC * 3);
      writeShape(next, to);
      morph = { from: pPos.slice(), to, next, prog: 0 };
      setShape(next);
    };

    let raf = 0;
    let visible = false;
    let elapsed = 0;
    let last = performance.now();
    const loop = () => {
      raf = visible ? requestAnimationFrame(loop) : 0;
      const now = performance.now();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      elapsed += dt;
      controls.update();
      pMat.uniforms.time.value = elapsed;

      if (morph) {
        morph.prog = Math.min(1, morph.prog + MORPH_SPEED);
        const e = 1 - Math.pow(1 - morph.prog, 3);
        for (let i = 0; i < pPos.length; i++) pPos[i] = morph.from[i] + (morph.to[i] - morph.from[i]) * e;
        pGeo.attributes.position.needsUpdate = true;
        if (morph.prog >= 1) {
          current = morph.next;
          morph = null;
        }
      }
      renderer.render(scene, camera);
    };

    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible && !raf) {
        last = performance.now();
        raf = requestAnimationFrame(loop);
      }
    });
    io.observe(container);

    const ro = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect;
      if (!w || !h) return;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    });
    ro.observe(container);

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      themeObserver.disconnect();
      controls.dispose();
      pGeo.dispose();
      pMat.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div ref={containerRef} className="relative h-full w-full cursor-grab overflow-hidden active:cursor-grabbing">
      <canvas ref={canvasRef} className="block h-full w-full touch-pan-y" />

      <span className="pointer-events-none absolute left-4 top-4 rounded-full border border-zinc-300 px-3 py-1.5 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-700 dark:border-zinc-700 dark:text-zinc-300 sm:left-6 sm:top-6">
        {SHAPES[shape].name}
      </span>
      <span className="pointer-events-none absolute right-4 top-4 font-mono text-[10px] uppercase tracking-[0.2em] text-zinc-600 dark:text-zinc-400 sm:right-6 sm:top-6">
        {fr ? 'Glisser pour explorer' : 'Drag to explore'}
      </span>

      <button
        type="button"
        onClick={() => morphRef.current()}
        className="absolute bottom-5 left-1/2 min-h-[44px] -translate-x-1/2 rounded-full border border-zinc-950 px-6 font-mono text-[11px] font-bold uppercase tracking-[0.2em] text-zinc-950 transition-colors hover:bg-zinc-950 hover:text-white dark:border-white dark:text-white dark:hover:bg-white dark:hover:text-zinc-950 sm:bottom-7"
      >
        {fr ? 'Transformer' : 'Morph shape'}
      </button>
    </div>
  );
};

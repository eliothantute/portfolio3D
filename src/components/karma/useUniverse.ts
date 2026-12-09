import { useEffect, useState } from 'react';
import * as THREE from 'three';
import type { KarmaEngine } from './KarmaEngine';
import type { MyceliumNetwork } from './MyceliumNetwork';
import { CORE_RADIUS, MAX_NETWORK_RADIUS, OWNER, TraceInput } from './growth/constants';
import { StoredTrace, UniverseStore, newTraceId, openUniverse, readMemory, recordMine } from './universeStore';

export type UniverseView = {
  mode: 'loading' | 'shared' | 'local';
  traces: number;
  visitors: number;
  /** Traces laissées par ce navigateur */
  mine: number;
  /** Premier passage de ce navigateur (ISO) */
  since: string;
  live: boolean;
  /** Incrémenté à chaque trace d'un autre visiteur reçue en direct */
  arrivals: number;
};

/** Traces chargées au démarrage (les plus récentes). Les plus anciennes se sont déjà dissoutes. */
const HISTORY = 500;
/** Au plus une trace enregistrée toutes les 1,2 s par navigateur (le reste reste local) */
const STORE_INTERVAL = 1200;

const round = (v: number) => Math.round(v * 1000) / 1000;

/**
 * Relie l'univers 3D à sa mémoire : charge l'histoire et la rejoue, transforme chaque geste en trace
 * (affichée tout de suite, enregistrée ensuite), et fait pousser en direct les traces des autres.
 */
export const useUniverse = (engine: KarmaEngine, network: MyceliumNetwork | null) => {
  const [view, setView] = useState<UniverseView>(() => {
    const memory = readMemory();
    return { mode: 'loading', traces: 0, visitors: 0, mine: memory.mine, since: memory.since, live: false, arrivals: 0 };
  });

  useEffect(() => {
    if (!network) return;
    let cancelled = false;
    let unsubscribe = () => {};
    let store: UniverseStore | null = null;
    let lastStored = -Infinity;
    const memory = readMemory();
    const known = new Set<string>();

    const toInput = (t: StoredTrace): TraceInput => ({
      id: t.id,
      x: t.x,
      y: t.y,
      z: t.z,
      strength: t.strength,
      owner: t.visitor === memory.visitor ? OWNER.mine : OWNER.others,
    });
    const grow = (traces: StoredTrace[], replay = 0) => {
      network.grow(traces.map(toInput), replay);
      engine.networkTraces = network.traces;
    };
    const refreshStats = () =>
      store?.stats().then((s) => {
        if (s && !cancelled) setView((v) => ({ ...v, traces: s.traces, visitors: s.visitors }));
      });

    engine.onGesture = (position, strength) => {
      // La cible est repoussée hors du cœur : le mycélium pousse toujours vers l'extérieur
      const p = position.clone();
      if (p.lengthSq() < 1e-6) p.set(0, 0, 1);
      const min = CORE_RADIUS * 1.3 + strength * 0.5;
      if (p.length() < min) p.setLength(min);
      if (p.length() > MAX_NETWORK_RADIUS) p.setLength(MAX_NETWORK_RADIUS);
      const trace: StoredTrace = {
        id: newTraceId(),
        x: round(p.x),
        y: round(p.y),
        z: round(p.z),
        strength: round(Math.min(2, Math.max(0.2, strength))),
        visitor: memory.visitor,
      };
      known.add(trace.id);
      grow([trace]);
      const mine = recordMine();
      setView((v) => ({ ...v, mine, traces: v.traces + 1 }));

      const now = performance.now();
      if (store && now - lastStored > STORE_INTERVAL) {
        lastStored = now;
        store.add(trace).then((ok) => {
          if (ok) refreshStats();
        });
      }
    };

    openUniverse(HISTORY).then(({ store: s, traces }) => {
      if (cancelled) return;
      store = s;
      traces.forEach((t) => known.add(t.id));
      // L'histoire se rejoue à l'arrivée : quelques secondes pour voir tout le réseau repousser
      grow(traces, Math.min(9, 2 + traces.length * 0.03));
      setView((v) => ({ ...v, mode: s.mode, traces: traces.length, visitors: s.mode === 'local' ? 1 : v.visitors }));
      refreshStats();

      unsubscribe = s.subscribe(
        (t) => {
          if (known.has(t.id)) return;
          known.add(t.id);
          grow([t]);
          // Quelqu'un, ailleurs, vient de toucher l'univers : une onde et un pouls le signalent
          engine.addRipple(new THREE.Vector3(t.x, t.y, t.z), 0.55);
          engine.pulse();
          setView((v) => ({ ...v, traces: v.traces + 1, arrivals: v.arrivals + 1 }));
        },
        (live) => {
          if (!cancelled) setView((v) => ({ ...v, live }));
        },
      );
    });

    return () => {
      cancelled = true;
      unsubscribe();
      engine.onGesture = null;
    };
  }, [engine, network]);

  return view;
};

import { useCallback, useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import type { KarmaEngine } from './KarmaEngine';
import type { MyceliumNetwork } from './MyceliumNetwork';
import { CORE_RADIUS, MAX_NETWORK_RADIUS, OWNER, TraceInput } from './growth/constants';
import {
  LeaveResult,
  StoredTrace,
  StoredWord,
  UniverseStore,
  newTraceId,
  openUniverse,
  readMemory,
  recordMine,
  recordWord,
} from './universeStore';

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
  /** Ce navigateur a déjà laissé sa trace écrite */
  wordLeft: boolean;
};

/** Un nom posé dans l'univers (nœud lumineux, affiché au survol) */
export type WordNode = { id: string; name: string; position: [number, number, number]; mine: boolean; born: number };

/** Traces chargées au démarrage (les plus récentes). Les plus anciennes se sont déjà dissoutes. */
const HISTORY = 500;
/** Au plus une trace enregistrée toutes les 1,2 s par navigateur (le reste reste local) */
const STORE_INTERVAL = 1200;

const round = (v: number) => Math.round(v * 1000) / 1000;
/** Noms refusés : liens et adresses (les noms sont publics) */
const LINK = /(https?:\/\/|www\.|\.(com|fr|net|org|io)\b)/i;
export const cleanName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, 24);
export const isValidName = (name: string) => cleanName(name).length > 0 && !LINK.test(name);

/**
 * Chaque trace écrite devient un astre : il est placé au-delà du mycélium, dans la même direction que
 * le point enregistré mais plus loin du cœur (pour briller seul, sans se perdre dans la lumière du réseau).
 */
const STAR_PUSH = 1.7;
const STAR_MIN = 7;
export const starPosition = (w: { x: number; y: number; z: number }): [number, number, number] => {
  const v = new THREE.Vector3(w.x, w.y, w.z);
  if (v.lengthSq() < 1e-6) v.set(0, 0, 1);
  v.setLength(Math.max(STAR_MIN, v.length() * STAR_PUSH));
  return [v.x, v.y, v.z];
};

/** Un filament part du mycélium vers chaque astre (jusqu'aux limites du réseau) */
const wordTrace = (w: StoredWord, mine: boolean): TraceInput => ({
  id: `word-${w.id}`,
  x: w.x,
  y: w.y,
  z: w.z,
  strength: 0.6,
  owner: mine ? OWNER.mine : OWNER.others,
});

/**
 * Relie l'univers 3D à sa mémoire : charge l'histoire et la rejoue, transforme chaque geste en trace
 * (affichée tout de suite, enregistrée ensuite), fait pousser en direct les traces des autres,
 * et gère les traces écrites (un nom par visiteur).
 */
export const useUniverse = (engine: KarmaEngine, network: MyceliumNetwork | null) => {
  const [view, setView] = useState<UniverseView>(() => {
    const memory = readMemory();
    return {
      mode: 'loading',
      traces: 0,
      visitors: 0,
      mine: memory.mine,
      since: memory.since,
      live: false,
      arrivals: 0,
      wordLeft: memory.word !== null,
    };
  });
  const [words, setWords] = useState<WordNode[]>([]);
  const storeRef = useRef<UniverseStore | null>(null);
  const knownWords = useRef(new Set<string>());

  const addWords = useCallback(
    (list: StoredWord[], born: number) => {
      const visitor = readMemory().visitor;
      const fresh = list.filter((w) => !knownWords.current.has(w.id));
      if (!fresh.length) return;
      fresh.forEach((w) => knownWords.current.add(w.id));
      network?.grow(fresh.map((w) => wordTrace(w, w.visitor === visitor)));
      setWords((current) => [
        ...current,
        ...fresh.map((w) => ({ id: w.id, name: w.name, position: starPosition(w), mine: w.visitor === visitor, born })),
      ]);
    },
    [network],
  );

  useEffect(() => {
    if (!network) return;
    let cancelled = false;
    let unsubscribe = () => {};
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
      storeRef.current?.stats().then((s) => {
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
      const store = storeRef.current;
      if (store && now - lastStored > STORE_INTERVAL) {
        lastStored = now;
        store.add(trace).then((ok) => {
          if (ok) refreshStats();
        });
      }
    };

    openUniverse(HISTORY).then(async ({ store: s, traces }) => {
      if (cancelled) return;
      storeRef.current = s;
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
        (w) => {
          if (cancelled || knownWords.current.has(w.id)) return;
          addWords([w], engine.time);
          engine.addRipple(new THREE.Vector3(w.x, w.y, w.z), 0.7);
        },
      );

      const existing = await s.loadWords();
      if (!cancelled) addWords(existing, -1e4);
    });

    return () => {
      cancelled = true;
      unsubscribe();
      engine.onGesture = null;
    };
  }, [engine, network, addWords]);

  /**
   * Laisser sa trace écrite. Le nom apparaît dans l'univers après `revealDelay` secondes (le temps
   * que les mots partent en fumée). Les mots sont confiés au stockage privé, jamais réaffichés.
   */
  const leaveWord = useCallback(
    async (name: string, message: string, revealDelay: number): Promise<LeaveResult> => {
      const store = storeRef.current;
      if (!store || !isValidName(name) || !message.trim()) return 'error';
      const memory = readMemory();
      // Une place au hasard dans le mycélium, entre le cœur et ses limites actuelles
      const dir = new THREE.Vector3(Math.random() - 0.5, (Math.random() - 0.5) * 0.7, Math.random() - 0.5).normalize();
      const reach = Math.min(MAX_NETWORK_RADIUS * 0.9, Math.max(4, engine.networkRadius * 0.85));
      const at = dir.multiplyScalar(CORE_RADIUS * 1.5 + Math.random() * (reach - CORE_RADIUS * 1.5));
      const word: StoredWord = {
        id: newTraceId(),
        name: cleanName(name),
        x: round(at.x),
        y: round(at.y),
        z: round(at.z),
        visitor: memory.visitor,
      };
      const result = await store.leaveWord(word, message.trim().slice(0, 280));
      if (result === 'ok') {
        recordWord({ id: word.id, name: word.name, message: message.trim().slice(0, 280) });
        window.setTimeout(() => {
          addWords([word], engine.time);
          engine.addRipple(new THREE.Vector3(...starPosition(word)), 0.9);
          engine.pulse();
        }, revealDelay * 1000);
      }
      if (result !== 'error') setView((v) => ({ ...v, wordLeft: true }));
      return result;
    },
    [engine, addWords],
  );

  /** Les mots d'une étoile : les vôtres (gardés dans ce navigateur) ou ceux, publics, d'un autre visiteur */
  const readMessage = useCallback(async (word: WordNode): Promise<string | null> => {
    const memory = readMemory().word;
    if (word.mine && memory?.id === word.id && memory.message) return memory.message;
    return (await storeRef.current?.readMessage(word.id)) ?? null;
  }, []);

  return { view, words, leaveWord, readMessage };
};

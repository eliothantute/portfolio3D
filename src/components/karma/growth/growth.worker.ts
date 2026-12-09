/// <reference lib="webworker" />
import { Mycelium } from './mycelium';
import type { GrowthChunk, WorkerRequest, WorkerResponse } from './constants';

/**
 * Web Worker : la croissance du mycélium est calculée ici, sur un autre cœur du processeur.
 * Rejouer des centaines de traces prend quelques dizaines de millisecondes : faites dans la page,
 * elles feraient saccader l'animation. Le résultat (des tableaux de nombres) est « transféré »
 * à la page sans copie.
 */
let mycelium: Mycelium | null = null;

const send = (chunk: GrowthChunk) => {
  const s = chunk.spores;
  const transfer = [chunk.from, chunk.to, chunk.birth, chunk.root, chunk.width, chunk.owner, s.position, s.birth, s.size, s.owner, s.serial, s.root, s.kind].map(
    (a) => a.buffer,
  );
  (self as unknown as DedicatedWorkerGlobalScope).postMessage({ type: 'chunk', chunk } satisfies WorkerResponse, transfer);
};

self.onmessage = (e: MessageEvent<WorkerRequest>) => {
  const msg = e.data;
  if (msg.type === 'init') {
    mycelium = new Mycelium(msg.capacity);
    return;
  }
  if (!mycelium) return;
  if (msg.type === 'grow') send(mycelium.grow(msg.traces, msg.pace, msg.span));
  else if (msg.type === 'auto') send(mycelium.auto(msg.counter, msg.pace));
};

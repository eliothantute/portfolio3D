import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Mémoire de Karma, à deux niveaux :
 *
 * 1. Le NAVIGATEUR se souvient (localStorage) : un identifiant anonyme tiré au hasard, le nombre de
 *    traces laissées et la date du premier passage. Rien de personnel : juste un nombre aléatoire.
 *
 * 2. L'UNIVERS est PARTAGÉ (Supabase) : chaque trace est enregistrée dans une base de données commune.
 *    Tous les visiteurs voient le même mycélium, et les nouvelles traces arrivent en direct.
 *    Sans configuration (clés absentes) ou si le service ne répond pas, on bascule en univers local :
 *    les traces restent dans ce navigateur.
 */

export type StoredTrace = { id: string; x: number; y: number; z: number; strength: number; visitor: string; created_at?: string };
export type UniverseStats = { traces: number; visitors: number };
export type BrowserMemory = { visitor: string; mine: number; since: string };

export interface UniverseStore {
  mode: 'shared' | 'local';
  /** Les traces les plus récentes, de la plus ancienne à la plus récente */
  load(limit: number): Promise<StoredTrace[]>;
  add(trace: StoredTrace): Promise<boolean>;
  /** Traces des autres visiteurs, en direct. Renvoie la fonction de désabonnement. */
  subscribe(onTrace: (t: StoredTrace) => void, onLive: (live: boolean) => void): () => void;
  stats(): Promise<UniverseStats | null>;
}

const KEYS = { visitor: 'karma.visitor', mine: 'karma.mine', since: 'karma.since', local: 'karma.local' };

// localStorage peut être indisponible (navigation privée, stockage bloqué) : on ne plante jamais
const read = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};
const write = (key: string, value: string) => {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* mémoire indisponible : l'univers fonctionne quand même, il oubliera simplement */
  }
};

const uuid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
      });

export const newTraceId = uuid;

export const readMemory = (): BrowserMemory => {
  let visitor = read(KEYS.visitor);
  if (!visitor) {
    visitor = uuid();
    write(KEYS.visitor, visitor);
  }
  let since = read(KEYS.since);
  if (!since) {
    since = new Date().toISOString();
    write(KEYS.since, since);
  }
  return { visitor, mine: Number(read(KEYS.mine)) || 0, since };
};

export const recordMine = (): number => {
  const mine = (Number(read(KEYS.mine)) || 0) + 1;
  write(KEYS.mine, String(mine));
  return mine;
};

const localStore = (): UniverseStore => {
  const all = (): StoredTrace[] => {
    try {
      return JSON.parse(read(KEYS.local) ?? '[]') as StoredTrace[];
    } catch {
      return [];
    }
  };
  return {
    mode: 'local',
    load: async (limit) => all().slice(-limit),
    add: async (trace) => {
      write(KEYS.local, JSON.stringify([...all(), trace].slice(-400)));
      return true;
    },
    subscribe: (_, onLive) => {
      onLive(false);
      return () => {};
    },
    stats: async () => ({ traces: all().length, visitors: 1 }),
  };
};

const TABLE = 'karma_traces';
const COLUMNS = 'id,x,y,z,strength,visitor,created_at';

const sharedStore = (client: SupabaseClient): UniverseStore => ({
  mode: 'shared',
  load: async (limit) => {
    const { data, error } = await client.from(TABLE).select(COLUMNS).order('created_at', { ascending: false }).limit(limit);
    if (error) throw error;
    return ((data ?? []) as StoredTrace[]).reverse();
  },
  add: async (trace) => {
    const { error } = await client.from(TABLE).insert({
      id: trace.id,
      x: trace.x,
      y: trace.y,
      z: trace.z,
      strength: trace.strength,
      visitor: trace.visitor,
    });
    return !error;
  },
  subscribe: (onTrace, onLive) => {
    const channel = client
      .channel('karma-traces')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLE }, (payload) => onTrace(payload.new as StoredTrace))
      .subscribe((status) => onLive(status === 'SUBSCRIBED'));
    return () => {
      client.removeChannel(channel);
    };
  },
  stats: async () => {
    const { data, error } = await client.from('karma_stats').select('traces,visitors').single();
    if (error || !data) return null;
    return data as UniverseStats;
  },
});

/** Univers partagé si Supabase est configuré et répond ; sinon univers local. */
export const openUniverse = async (limit: number): Promise<{ store: UniverseStore; traces: StoredTrace[] }> => {
  const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
  const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
  if (url && key) {
    try {
      // Le client Supabase n'est téléchargé que sur cette page
      const { createClient } = await import('@supabase/supabase-js');
      const client = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
      const store = sharedStore(client);
      return { store, traces: await store.load(limit) };
    } catch {
      /* service injoignable : on continue en local */
    }
  }
  const store = localStore();
  return { store, traces: await store.load(limit) };
};

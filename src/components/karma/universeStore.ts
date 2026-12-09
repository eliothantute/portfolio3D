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
export type BrowserMemory = { visitor: string; mine: number; since: string; word: { id: string; name: string; message?: string } | null };
/** Trace écrite : le nom et la position de son nœud (les mots, eux, ne sont jamais relus par le site) */
export type StoredWord = { id: string; name: string; x: number; y: number; z: number; visitor: string; created_at?: string };
export type LeaveResult = 'ok' | 'exists' | 'error';

export interface UniverseStore {
  mode: 'shared' | 'local';
  /** Les traces les plus récentes, de la plus ancienne à la plus récente */
  load(limit: number): Promise<StoredTrace[]>;
  add(trace: StoredTrace): Promise<boolean>;
  /** Traces des autres visiteurs, en direct. Renvoie la fonction de désabonnement. */
  subscribe(onTrace: (t: StoredTrace) => void, onLive: (live: boolean) => void, onWord?: (w: StoredWord) => void): () => void;
  stats(): Promise<UniverseStats | null>;
  /** Traces écrites (noms) déjà laissées */
  loadWords(): Promise<StoredWord[]>;
  /** Laisser sa trace écrite (une seule par navigateur) */
  leaveWord(word: StoredWord, message: string): Promise<LeaveResult>;
  /** Les mots d'une étoile, s'ils sont publics (null sinon) */
  readMessage(id: string): Promise<string | null>;
}

const KEYS = { visitor: 'karma.visitor', mine: 'karma.mine', since: 'karma.since', local: 'karma.local', word: 'karma.word', localWords: 'karma.local.words' };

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
  let word: BrowserMemory['word'] = null;
  try {
    word = JSON.parse(read(KEYS.word) ?? 'null');
  } catch {
    word = null;
  }
  return { visitor, mine: Number(read(KEYS.mine)) || 0, since, word };
};

/** Ce navigateur a laissé sa trace écrite : on s'en souvient (l'invitation ne revient plus) */
/** Les mots ne sont gardés que dans ce navigateur, pour que leur auteur puisse les relire */
export const recordWord = (word: { id: string; name: string; message?: string }) => write(KEYS.word, JSON.stringify(word));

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
    loadWords: async () => {
      try {
        return JSON.parse(read(KEYS.localWords) ?? '[]') as StoredWord[];
      } catch {
        return [];
      }
    },
    // Univers local : seul le nom reste, dans ce navigateur ; les mots ne sont enregistrés nulle part
    leaveWord: async (word) => {
      if (readMemory().word) return 'exists';
      let words: StoredWord[] = [];
      try {
        words = JSON.parse(read(KEYS.localWords) ?? '[]') as StoredWord[];
      } catch {
        words = [];
      }
      write(KEYS.localWords, JSON.stringify([...words, word]));
      return 'ok';
    },
    // Univers local : seules vos propres mots existent, gardés avec votre trace écrite
    readMessage: async () => null,
  };
};

const TABLE = 'karma_traces';
const COLUMNS = 'id,x,y,z,strength,visitor,created_at';

const sharedStore = (client: SupabaseClient): UniverseStore => ({
  mode: 'shared',
  load: async (limit) => {
    // Supabase renvoie au plus 1000 lignes par requête : on lit l'histoire par pages
    const PAGE = 1000;
    const rows: StoredTrace[] = [];
    for (let from = 0; from < limit; from += PAGE) {
      const { data, error } = await client
        .from(TABLE)
        .select(COLUMNS)
        .order('created_at', { ascending: false })
        .range(from, Math.min(limit, from + PAGE) - 1);
      if (error) throw error;
      const page = (data ?? []) as StoredTrace[];
      rows.push(...page);
      if (page.length < PAGE) break;
    }
    return rows.reverse();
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
  subscribe: (onTrace, onLive, onWord) => {
    const channel = client
      .channel('karma-traces')
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: TABLE }, (payload) => onTrace(payload.new as StoredTrace))
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'karma_words' }, (payload) => onWord?.(payload.new as StoredWord))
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
  loadWords: async () => {
    const { data, error } = await client
      .from('karma_words')
      .select('id,name,x,y,z,visitor,created_at')
      .order('created_at', { ascending: true })
      .limit(400);
    // Table absente (karma_words.sql pas encore exécuté) : pas de traces écrites, rien ne casse
    if (error) return [];
    return (data ?? []) as StoredWord[];
  },
  leaveWord: async (word, message) => {
    const { data, error } = await client.rpc('karma_leave_word', {
      p_id: word.id,
      p_visitor: word.visitor,
      p_name: word.name,
      p_message: message,
      p_x: word.x,
      p_y: word.y,
      p_z: word.z,
    });
    if (error) return 'error';
    return data === 'exists' ? 'exists' : 'ok';
  },
  readMessage: async (id) => {
    const { data, error } = await client.rpc('karma_word_message', { p_id: id });
    // Fonction absente (karma_words_public.sql pas encore exécuté) ou mots privés : rien à lire
    if (error || typeof data !== 'string') return null;
    return data;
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

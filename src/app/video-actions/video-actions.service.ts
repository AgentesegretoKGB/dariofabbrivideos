import { Injectable, NgZone, effect, inject, signal } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { FeedbackService } from '../feedback/feedback.service';

export interface Mark { watched: boolean; liked: boolean; watchlist: boolean; }
export type MarkKey = keyof Mark;
export interface DiaryEntry {
  id: number; video_id: string; watched_on: string; stars: number | null;
  review: string | null; rewatch: boolean; liked: boolean; created_at: string;
}
export interface VideoList { id: string; name: string; created_at: string; items: string[]; is_public?: boolean; }
/** Lista vista dagli altri (ricerca nel catalogo, pagina della lista, revisione). */
export interface CommunityList extends VideoList { user_id: string; username: string | null; hidden: boolean; }
export interface MyComment { id: number; item_type: 'video' | 'map'; item_id: string; body: string; created_at: string; }
export interface LogInput { watched_on: string; stars: number; review: string; rewatch: boolean; liked: boolean; }

const NONE: Mark = { watched: false, liked: false, watchlist: false };

/**
 * Azioni personali sui video, come su Letterboxd: visto, mi piace, guarda più tardi,
 * diario delle visioni e liste. Il voto a stelle è quello di FeedbackService (tabella ratings).
 */
@Injectable({ providedIn: 'root' })
export class VideoActionsService {
  private auth = inject(AuthService);
  private fb = inject(FeedbackService);
  private zone = inject(NgZone);

  /** false finché su Supabase non è stato eseguito supabase/video-azioni.sql */
  readonly available = signal(true);
  readonly marks = signal<Map<string, Mark>>(new Map());
  readonly lists = signal<VideoList[]>([]);
  readonly loaded = signal(false);
  private loadedFor: string | null = null;

  constructor() {
    effect(() => {
      const id = this.auth.user()?.id ?? null;
      if (id === this.loadedFor) return;
      this.loadedFor = id;
      this.zone.run(() => { this.marks.set(new Map()); this.lists.set([]); this.loaded.set(false); });
      if (id) setTimeout(() => this.load());
    });
  }

  mark(videoId: string): Mark { return this.marks().get(videoId) ?? NONE; }

  private missing(e: any) { return !!e && (e.code === 'PGRST205' || e.code === '42P01'); }
  private fail(e: any): string {
    if (this.missing(e)) { this.zone.run(() => this.available.set(false)); return 'Queste funzioni non sono ancora attive sul sito.'; }
    return e?.message || String(e);
  }

  async load() {
    const uid = this.auth.user()?.id;
    if (!uid) return;
    const c = await this.auth.client();
    const [m, l] = await Promise.all([
      c.from('video_marks').select('video_id,watched,liked,watchlist').eq('user_id', uid).limit(10000),
      this.ownLists(c, uid),
    ]);
    if (m.error) { this.fail(m.error); return; }
    if (l.error) { this.fail(l.error); return; }
    if (this.auth.user()?.id !== uid) return;
    this.zone.run(() => {
      this.marks.set(new Map((m.data || []).map((r: any) => [r.video_id, { watched: r.watched, liked: r.liked, watchlist: r.watchlist }])));
      this.lists.set((l.data || []).map((r: any) => ({
        id: r.id, name: r.name, created_at: r.created_at, is_public: r.is_public,
        items: (r.video_list_items || []).sort((a: any, b: any) => a.added_at.localeCompare(b.added_at)).map((i: any) => i.video_id),
      })));
      this.loaded.set(true);
    });
  }

  /** Le proprie liste; se liste-pubbliche.sql non è ancora stato eseguito, senza la colonna is_public. */
  private async ownLists(c: any, uid: string) {
    const q = (cols: string) => c.from('video_lists').select(cols).eq('user_id', uid).order('created_at');
    const r = await q('id,name,created_at,is_public,video_list_items(video_id,added_at)');
    if (r.error && (r.error.code === '42703' || r.error.code === 'PGRST204')) {
      this.zone.run(() => this.communityAvailable.set(false));
      return q('id,name,created_at,video_list_items(video_id,added_at)');
    }
    return r;
  }

  /** false finché non è stato eseguito supabase/liste-pubbliche.sql */
  readonly communityAvailable = signal(true);

  private toCommunity(r: any): CommunityList {
    return {
      id: r.id, name: r.name, created_at: r.created_at, user_id: r.user_id, username: r.profiles?.username ?? null,
      is_public: r.is_public, hidden: !!r.hidden,
      items: (r.video_list_items || []).sort((a: any, b: any) => (a.added_at || '').localeCompare(b.added_at || '')).map((i: any) => i.video_id),
    };
  }
  private communityError(e: any): string {
    if (this.missing(e) || e.code === '42703' || e.code === 'PGRST204' || e.code === 'PGRST200') {
      this.zone.run(() => this.communityAvailable.set(false));
      return 'Le liste della community non sono ancora attive sul sito.';
    }
    return e?.message || String(e);
  }
  private readonly LIST_COLS = 'id,name,created_at,user_id,is_public,hidden,profiles(username),video_list_items(video_id,added_at)';

  /** Liste pubbliche dalla più recente; con all=true anche quelle nascoste (solo amministratori). Mai le private. */
  async communityLists(all = false): Promise<CommunityList[]> {
    const c = await this.auth.client();
    let q = c.from('video_lists').select(this.LIST_COLS).eq('is_public', true);
    if (!all) q = q.eq('hidden', false);
    const { data, error } = await q.order('created_at', { ascending: false }).limit(1000);
    if (error) throw new Error(this.communityError(error));
    return (data || []).map((r: any) => this.toCommunity(r));
  }

  async getList(id: string): Promise<CommunityList | null> {
    const c = await this.auth.client();
    const { data, error } = await c.from('video_lists').select(this.LIST_COLS).eq('id', id).maybeSingle();
    if (error) {
      if (error.code === '22P02') return null;   // id non valido
      throw new Error(this.communityError(error));
    }
    return data ? this.toCommunity(data) : null;
  }

  async setPublic(listId: string, on: boolean): Promise<string | null> {
    const c = await this.auth.client();
    const { error } = await c.from('video_lists').update({ is_public: on }).eq('id', listId);
    if (error) return this.communityError(error);
    this.zone.run(() => this.lists.update(ls => ls.map(l => l.id === listId ? { ...l, is_public: on } : l)));
    return null;
  }

  /** Solo amministratori: nasconde (o rimostra) una lista al pubblico. */
  async setHidden(listId: string, hidden: boolean): Promise<string | null> {
    const c = await this.auth.client();
    const { data, error } = await c.from('video_lists').update({ hidden }).eq('id', listId).select('hidden');
    if (error) return this.communityError(error);
    if (!data?.length || !!(data[0] as any).hidden !== hidden) return 'Modifica non salvata: serve un account amministratore.';
    return null;
  }

  /** I propri commenti (video e mappe), dal più recente. */
  async myComments(): Promise<MyComment[]> {
    const uid = this.auth.user()?.id;
    if (!uid) return [];
    const c = await this.auth.client();
    const { data, error } = await c.from('comments').select('id,item_type,item_id,body,created_at').eq('user_id', uid)
      .order('created_at', { ascending: false }).limit(500);
    if (error) throw new Error(error.message);
    return (data || []) as MyComment[];
  }

  /** Salva i segni di un video; se sono tutti spenti cancella la riga. */
  private async saveMark(videoId: string, next: Mark): Promise<string | null> {
    const uid = this.auth.user()?.id;
    if (!uid) return 'Accedi per usare questa funzione.';
    const prev = this.mark(videoId);
    this.zone.run(() => this.marks.update(mm => { const n = new Map(mm); n.set(videoId, next); return n; }));
    const c = await this.auth.client();
    const { error } = next.watched || next.liked || next.watchlist
      ? await c.from('video_marks').upsert({ user_id: uid, video_id: videoId, ...next, updated_at: new Date().toISOString() })
      : await c.from('video_marks').delete().match({ user_id: uid, video_id: videoId });
    if (error) {
      this.zone.run(() => this.marks.update(mm => { const n = new Map(mm); n.set(videoId, prev); return n; }));
      return this.fail(error);
    }
    return null;
  }

  /** Accende o spegne un segno. Come su Letterboxd: segnare «visto» toglie il video da «guarda più tardi». */
  toggle(videoId: string, key: MarkKey): Promise<string | null> {
    const m = { ...this.mark(videoId) };
    m[key] = !m[key];
    if (key === 'watched' && m.watched) m.watchlist = false;
    if (key === 'liked' && m.liked) m.watched = true;
    return this.saveMark(videoId, m);
  }

  /** Il voto segna il video come visto. */
  async rate(videoId: string, stars: number): Promise<string | null> {
    const err = await this.fb.rate('video', videoId, stars);
    if (err) return err;
    const m = this.mark(videoId);
    if (stars && !m.watched) return this.saveMark(videoId, { ...m, watched: true, watchlist: false });
    return null;
  }

  async diary(): Promise<DiaryEntry[]> {
    const uid = this.auth.user()?.id;
    if (!uid) return [];
    const c = await this.auth.client();
    const { data, error } = await c.from('video_logs').select('*').eq('user_id', uid)
      .order('watched_on', { ascending: false }).order('created_at', { ascending: false }).limit(1000);
    if (error) throw new Error(this.fail(error));
    return data as DiaryEntry[];
  }

  /** Registra una visione nel diario; aggiorna visto, mi piace e voto. */
  async log(videoId: string, e: LogInput): Promise<string | null> {
    const uid = this.auth.user()?.id;
    if (!uid) return 'Accedi per registrare una visione.';
    const review = e.review.trim();
    if (review.length > 4000) return 'La recensione è troppo lunga (massimo 4000 caratteri).';
    const c = await this.auth.client();
    const { error } = await c.from('video_logs').insert({
      user_id: uid, video_id: videoId, watched_on: e.watched_on, stars: e.stars || null,
      review: review || null, rewatch: e.rewatch, liked: e.liked,
    });
    if (error) return this.fail(error);
    const m = this.mark(videoId);
    const err = await this.saveMark(videoId, { watched: true, liked: m.liked || e.liked, watchlist: false });
    if (err) return err;
    if (e.stars) return this.fb.rate('video', videoId, e.stars);
    return null;
  }

  async deleteLog(id: number): Promise<string | null> {
    const c = await this.auth.client();
    const { error } = await c.from('video_logs').delete().eq('id', id);
    return error ? this.fail(error) : null;
  }

  async createList(name: string, firstVideo?: string): Promise<string | null> {
    const uid = this.auth.user()?.id;
    if (!uid) return 'Accedi per creare una lista.';
    const n = name.trim();
    if (!n) return 'Scrivi il nome della lista.';
    if (n.length > 80) return 'Il nome è troppo lungo (massimo 80 caratteri).';
    const c = await this.auth.client();
    const { data, error } = await c.from('video_lists').insert({ user_id: uid, name: n })
      .select(this.communityAvailable() ? 'id,name,created_at,is_public' : 'id,name,created_at').single();
    if (error) return this.fail(error);
    const list: VideoList = { ...(data as any), items: [] };
    this.zone.run(() => this.lists.update(l => [...l, list]));
    return firstVideo ? this.setInList(list.id, firstVideo, true) : null;
  }

  async setInList(listId: string, videoId: string, on: boolean): Promise<string | null> {
    const c = await this.auth.client();
    const { error } = on
      ? await c.from('video_list_items').upsert({ list_id: listId, video_id: videoId })
      : await c.from('video_list_items').delete().match({ list_id: listId, video_id: videoId });
    if (error) return this.fail(error);
    this.zone.run(() => this.lists.update(ls => ls.map(l => l.id !== listId ? l : {
      ...l, items: on ? (l.items.includes(videoId) ? l.items : [...l.items, videoId]) : l.items.filter(v => v !== videoId),
    })));
    return null;
  }

  async renameList(listId: string, name: string): Promise<string | null> {
    const n = name.trim();
    if (!n) return 'Scrivi il nome della lista.';
    const c = await this.auth.client();
    const { error } = await c.from('video_lists').update({ name: n }).eq('id', listId);
    if (error) return this.fail(error);
    this.zone.run(() => this.lists.update(ls => ls.map(l => l.id === listId ? { ...l, name: n } : l)));
    return null;
  }

  async deleteList(listId: string): Promise<string | null> {
    const c = await this.auth.client();
    const { error } = await c.from('video_lists').delete().eq('id', listId);
    if (error) return this.fail(error);
    this.zone.run(() => this.lists.update(ls => ls.filter(l => l.id !== listId)));
    return null;
  }
}

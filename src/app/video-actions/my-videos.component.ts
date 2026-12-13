import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { CatalogVideo, toCatalogVideo } from '../shared/catalog-video';
import { FeedbackService } from '../feedback/feedback.service';
import { DiaryEntry, MyComment, VideoActionsService, VideoList } from './video-actions.service';

type Tab = 'watched' | 'liked' | 'watchlist' | 'diary' | 'lists' | 'comments';
const DAY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });

/** «I tuoi video» nella pagina dell'account: visti, guarda più tardi, mi piace, recensioni, liste e commenti. */
@Component({
  selector: 'app-my-videos',
  standalone: true,
  imports: [FormsModule, RouterLink, HttpClientModule],
  template: `
    <section class="mv" aria-labelledby="mv-title">
      <h2 id="mv-title" class="mv__title">I tuoi video</h2>
      @if (!acts.available()) {
        <p class="mv__note">Queste funzioni non sono ancora attive sul sito.</p>
      } @else {
        <div class="mv__tabs" role="tablist">
          @for (t of tabs; track t.k) {
            <button type="button" role="tab" [attr.aria-selected]="tab() === t.k" (click)="pick(t.k)">{{ t.label }}@if (count(t.k) != null) { <span>{{ count(t.k) }}</span> }</button>
          }
        </div>

        @if (tab() === 'diary') {
          @if (diaryLoading()) { <p class="mv__note">Carico il diario…</p> }
          @else if (!diary().length) { <p class="mv__note">Nessuna recensione: nella pagina di un video (i tre puntini •••) scegli «Recensisci».</p> }
          @else {
            <ul class="mv__list">
              @for (d of diary(); track d.id) {
                <li class="mv__item">
                  <a class="mv__thumb" [routerLink]="['/video', d.video_id]"><img [src]="thumb(d.video_id)" alt="" loading="lazy" /></a>
                  <div class="mv__body">
                    <a class="mv__name" [routerLink]="['/video', d.video_id]">{{ title(d.video_id) }}</a>
                    <p class="mv__meta">{{ day(d.watched_on) }}@if (d.stars) { · <span class="mv__stars">{{ '★'.repeat(d.stars) }}</span> }@if (d.liked) { · <span class="mv__heart">♥</span> }@if (d.rewatch) { · rivisto }</p>
                    @if (d.review) { <p class="mv__review">{{ d.review }}</p> }
                  </div>
                  <button type="button" class="mv__x" (click)="delLog(d)" aria-label="Cancella la recensione" title="Cancella la recensione">×</button>
                </li>
              }
            </ul>
          }
        } @else if (tab() === 'comments') {
          @if (commentsLoading()) { <p class="mv__note">Carico i commenti…</p> }
          @else if (!comments().length) { <p class="mv__note">Non hai ancora scritto nessun commento.</p> }
          @else {
            <ul class="mv__list">
              @for (c of comments(); track c.id) {
                <li class="mv__item">
                  @if (c.item_type === 'video') {
                    <a class="mv__thumb" [routerLink]="['/video', c.item_id]"><img [src]="thumb(c.item_id)" alt="" loading="lazy" /></a>
                  }
                  <div class="mv__body">
                    @if (c.item_type === 'video') { <a class="mv__name" [routerLink]="['/video', c.item_id]">{{ title(c.item_id) }}</a> }
                    @else { <a class="mv__name" [routerLink]="['/mappe', c.item_id]">Mappa</a> }
                    <p class="mv__meta">{{ when(c.created_at) }}</p>
                    <p class="mv__review">{{ c.body }}</p>
                  </div>
                </li>
              }
            </ul>
          }
        } @else if (tab() === 'lists') {
          @if (!acts.lists().length) { <p class="mv__note">Non hai ancora nessuna lista: creane una nella pagina di un video (i tre puntini •••), alla voce «Lista».</p> }
          @for (l of acts.lists(); track l.id) {
            <details class="mv__lst">
              <summary><span>{{ l.name }}</span>@if (l.is_public === false) { <small class="mv__priv">Privata</small> }<small>{{ l.items.length }} video</small></summary>
              <ul class="mv__list">
                @for (id of l.items; track id) {
                  <li class="mv__item">
                    <a class="mv__thumb" [routerLink]="['/video', id]"><img [src]="thumb(id)" alt="" loading="lazy" /></a>
                    <div class="mv__body"><a class="mv__name" [routerLink]="['/video', id]">{{ title(id) }}</a></div>
                    <button type="button" class="mv__x" (click)="acts.setInList(l.id, id, false)" aria-label="Togli dalla lista" title="Togli dalla lista">×</button>
                  </li>
                } @empty { <li class="mv__note">Lista vuota.</li> }
              </ul>
              <div class="mv__lact">
                @if (l.is_public !== undefined) {
                  <label class="mv__pub"><input type="checkbox" [checked]="l.is_public" (change)="setPublic(l, $any($event.target).checked)" /> Pubblica (cercabile nel catalogo)</label>
                  @if (l.is_public) { <a [routerLink]="['/lista', l.id]">Apri</a> }
                }
                <button type="button" (click)="rename(l)">Rinomina</button>
                <button type="button" class="is-danger" (click)="delList(l)">Elimina la lista</button>
              </div>
            </details>
          }
        } @else {
          @if (!ids().length) { <p class="mv__note">{{ empty[tab()] }}</p> }
          <ul class="mv__grid">
            @for (id of ids(); track id) {
              <li><a [routerLink]="['/video', id]" class="mv__card">
                <img [src]="thumb(id)" alt="" loading="lazy" /><span>{{ title(id) }}</span>
                @if (fb.myRating('video', id); as s) { <small class="mv__stars">{{ '★'.repeat(s) }}</small> }
              </a></li>
            }
          </ul>
        }
        @if (msg()) { <p class="mv__note" role="status">{{ msg() }}</p> }
      }
    </section>
  `,
  styles: [`
    .mv { margin: var(--space-6, 32px) 0; }
    .mv__title { margin: 0 0 12px; font-family: var(--font-head); font-weight: 800; font-size: 26px; }
    .mv__tabs { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 14px; }
    .mv__tabs button { height: 36px; padding: 0 12px; border: 0; border-radius: 99px; background: none; color: var(--subtle); font: 700 14px var(--font-serif); cursor: pointer; }
    .mv__tabs button span { margin-left: 5px; font-weight: 500; opacity: .75; }
    .mv__tabs button:hover, .mv__tabs button[aria-selected="true"] { background: var(--accent-soft); color: var(--ink); }
    .mv__note { color: var(--subtle); font-size: 15px; }
    .mv__grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 14px; }
    .mv__card { display: grid; gap: 6px; color: var(--ink); text-decoration: none; font-size: 14px; line-height: 19px; font-weight: 600; }
    .mv__card img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px; background: var(--surface-sunken); }
    .mv__card span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .mv__stars { color: var(--rv-red, #e2523e); letter-spacing: 1px; }
    .mv__heart { color: var(--rv-red, #e2523e); }
    .mv__list { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
    .mv__item { display: flex; gap: 12px; align-items: flex-start; padding: 10px 0; border-bottom: 1px solid var(--border); }
    .mv__thumb img { width: 112px; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 6px; display: block; background: var(--surface-sunken); }
    .mv__body { flex: 1; min-width: 0; }
    .mv__name { color: var(--ink); font-weight: 700; text-decoration: none; }
    .mv__name:hover { text-decoration: underline; }
    .mv__meta { margin: 2px 0 0; font-size: 14px; color: var(--subtle); }
    .mv__review { margin: 6px 0 0; font-size: 15px; white-space: pre-line; }
    .mv__x { flex: none; width: 32px; height: 32px; border: 0; border-radius: 99px; background: none; color: var(--subtle); font-size: 22px; cursor: pointer; }
    .mv__x:hover { background: var(--surface-sunken); color: var(--ink); }
    .mv__lst { border: 1px solid var(--border); border-radius: 12px; background: var(--card-bg); margin-bottom: 10px; padding: 0 14px; }
    .mv__lst summary { display: flex; align-items: center; gap: 10px; min-height: 50px; cursor: pointer; font-weight: 700; }
    .mv__lst summary span { flex: 1; }
    .mv__lst summary small { color: var(--subtle); font-weight: 500; }
    .mv__lact { display: flex; flex-wrap: wrap; align-items: center; gap: 14px; padding: 10px 0 14px; }
    .mv__lact a { font: 600 14px var(--font-serif); color: var(--ink); }
    .mv__pub { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; cursor: pointer; margin-right: auto; }
    .mv__pub input { width: 17px; height: 17px; accent-color: var(--ink); }
    .mv__priv { padding: 1px 8px; border-radius: 99px; background: var(--surface-sunken); font-size: 12px; }
    .mv__lact button { border: 0; background: none; padding: 0; font: 600 14px var(--font-serif); color: var(--ink); text-decoration: underline; cursor: pointer; }
    .mv__lact .is-danger { color: var(--danger, #a12a1f); }
  `]
})
export class MyVideosComponent implements OnInit {
  readonly acts = inject(VideoActionsService);
  readonly fb = inject(FeedbackService);
  private http = inject(HttpClient);

  readonly tabs: { k: Tab; label: string }[] = [
    { k: 'watched', label: 'Visti' }, { k: 'watchlist', label: 'Guarda più tardi' }, { k: 'liked', label: 'Mi piace' },
    { k: 'diary', label: 'Recensioni' }, { k: 'lists', label: 'Liste' }, { k: 'comments', label: 'Commenti' },
  ];
  readonly empty: { [k: string]: string } = {
    watched: 'Nessun video segnato come visto.', liked: 'Nessun video tra i «Mi piace».', watchlist: 'Nessun video da guardare più tardi.',
  };
  tab = signal<Tab>('watched');
  msg = signal('');
  diary = signal<DiaryEntry[]>([]);
  diaryLoading = signal(false);
  private diaryLoaded = false;
  comments = signal<MyComment[]>([]);
  commentsLoading = signal(false);
  private commentsLoaded = false;
  private videos = signal<Map<string, CatalogVideo>>(new Map());

  readonly ids = computed(() => {
    const t = this.tab();
    if (t === 'diary' || t === 'lists' || t === 'comments') return [];
    return [...this.acts.marks().entries()].filter(([, m]) => m[t]).map(([id]) => id);
  });

  ngOnInit() {
    this.fb.loadStats('video');
    this.http.get<any[]>('assets/videos.json').subscribe(d => {
      const m = new Map<string, CatalogVideo>();
      for (const v of d.map(x => toCatalogVideo(x))) if (v.youtubeId) m.set(v.youtubeId, v);
      this.videos.set(m);
    });
  }

  count(t: Tab): number | null {
    if (t === 'diary') return this.diaryLoaded ? this.diary().length : null;
    if (t === 'comments') return this.commentsLoaded ? this.comments().length : null;
    if (t === 'lists') return this.acts.lists().length;
    return [...this.acts.marks().values()].filter(m => m[t]).length;
  }

  async pick(t: Tab) {
    this.tab.set(t); this.msg.set('');
    if (t === 'diary' && !this.diaryLoaded) {
      this.diaryLoading.set(true);
      try { this.diary.set(await this.acts.diary()); this.diaryLoaded = true; }
      catch (e: any) { this.msg.set(e?.message || String(e)); }
      this.diaryLoading.set(false);
    }
    if (t === 'comments' && !this.commentsLoaded) {
      this.commentsLoading.set(true);
      try { this.comments.set(await this.acts.myComments()); this.commentsLoaded = true; }
      catch (e: any) { this.msg.set(e?.message || String(e)); }
      this.commentsLoading.set(false);
    }
  }
  when(s: string) { const d = new Date(s); return isNaN(d.getTime()) ? '' : DAY.format(d); }
  async setPublic(l: VideoList, on: boolean) { this.msg.set((await this.acts.setPublic(l.id, on)) || ''); }

  title(id: string) { return this.videos().get(id)?.title || 'Video ' + id; }
  thumb(id: string) { return `https://img.youtube.com/vi/${id}/mqdefault.jpg`; }
  day(s: string) { const [y, m, d] = s.split('-').map(Number); return DAY.format(new Date(y, m - 1, d)); }

  async delLog(d: DiaryEntry) {
    if (!confirm('Vuoi togliere questa visione dal diario?')) return;
    const err = await this.acts.deleteLog(d.id);
    if (err) { this.msg.set(err); return; }
    this.diary.update(l => l.filter(x => x.id !== d.id));
  }
  async rename(l: VideoList) {
    const n = prompt('Nuovo nome della lista', l.name);
    if (n == null) return;
    this.msg.set((await this.acts.renameList(l.id, n)) || '');
  }
  async delList(l: VideoList) {
    if (!confirm(`Vuoi eliminare la lista «${l.name}»?`)) return;
    this.msg.set((await this.acts.deleteList(l.id)) || '');
  }
}

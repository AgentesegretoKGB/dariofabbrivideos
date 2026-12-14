import { Component, HostListener, OnInit, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { SafeUrlPipe } from './safe-url.pipe';
import { CatalogVideo, Category, CATEGORY_LABEL, norm, toCatalogVideo, youtubeId } from '../shared/catalog-video';

type Video = CatalogVideo;
type Sort = 'newest' | 'oldest' | 'title';
type Facet = 'categoria' | 'formato' | 'canale' | 'argomento' | 'anno';
/** Un canale compare tra i filtri solo se ha almeno questi video nel catalogo. */
const MIN_CHANNEL_VIDEOS = 2;
const FACET_LABEL: { [k in Facet]: string } = { categoria: 'Categoria', formato: 'Formato', canale: 'Canale', argomento: 'Argomento', anno: 'Anno' };

export interface Option { value: string; label: string; count: number; selected: boolean; }
export interface ActiveFilter { key: string; label: string; remove: () => void; }

const PAGE_SIZE = 24;
const SORT_LABEL: { [k in Sort]: string } = { newest: 'Più recenti', oldest: 'Più vecchi', title: 'Titolo A–Z' };

const slug = (s: string) => norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

import { StarsSummaryComponent } from '../feedback/stars-summary.component';
import { FeedbackService } from '../feedback/feedback.service';
import { MgEvent, MinigameService, Phrase } from '../minigames/minigame.service';
import { PolymarketResultDialogComponent } from '../minigames/polymarket-result-dialog.component';
import { CommunityList, MarkKey, VideoActionsService } from '../video-actions/video-actions.service';

@Component({
  selector: 'app-catalog',
  standalone: true,
  imports: [CommonModule, FormsModule, HttpClientModule, SafeUrlPipe, StarsSummaryComponent, PolymarketResultDialogComponent, RouterLink],
  templateUrl: './catalog.component.html',
  styleUrls: ['./catalog.component.css']
})
export class CatalogComponent implements OnInit {
  readonly auth = inject(AuthService);
  constructor(public acts: VideoActionsService, private minigames: MinigameService, private feedback: FeedbackService, private http: HttpClient, private route: ActivatedRoute, private router: Router) {}

  readonly sortLabel = SORT_LABEL;
  readonly categoryLabel = CATEGORY_LABEL;

  videos: Video[] = [];
  loading = true;
  loadError: string | null = null;
  playingId: number | null = null;
  /** ?video=<id YouTube>: mostra solo quel video (link condiviso). */
  focusId = '';

  // Stato dei filtri
  query = '';
  category: Category = '';
  formats = new Set<string>();
  channels = new Set<string>();
  /** canali con almeno MIN_CHANNEL_VIDEOS video: gli unici filtrabili */
  private channelOk = new Set<string>();
  topics = new Set<string>();
  years = new Set<string>();
  sortBy: Sort = 'newest';

  // Stato dell'interfaccia
  openMenu: Facet | 'ordina' | null = null;
  sheetOpen = false;
  topicSearch = '';
  sheetShowAll: { [k: string]: boolean } = {};
  visibleCount = PAGE_SIZE;

  // Cache dei risultati
  results: Video[] = [];
  options: { [k in Facet]: Option[] } = { categoria: [], formato: [], canale: [], argomento: [], anno: [] };

  ngOnInit(): void {
    this.loadPolymarket();
    this.readUrl();
    this.http.get<any[]>('assets/videos.json').subscribe({
      next: data => {
        this.videos = data.map(v => toCatalogVideo(v)).filter(v => v.title);
        const per = new Map<string, number>();
        for (const v of this.videos) if (v.channel) per.set(v.channel, (per.get(v.channel) || 0) + 1);
        this.channelOk = new Set([...per].filter(([, n]) => n >= MIN_CHANNEL_VIDEOS).map(([c]) => c));
        this.loading = false;
        this.recompute(false);
      },
      error: err => {
        this.loadError = String(err?.message ?? err);
        this.loading = false;
      }
    });
  }


  // ---------- Filtri ----------

  private matches(v: Video, skip?: Facet): boolean {
    if (this.focusId && v.youtubeId !== this.focusId) return false;
    if (this.query) {
      const words = norm(this.query).split(/\s+/).filter(Boolean);
      if (!words.every(w => v.haystack.includes(w))) return false;
    }
    if (skip !== 'categoria' && this.category && v.category !== this.category) return false;
    if (skip !== 'formato' && this.formats.size && !v.formats.some(f => this.formats.has(f))) return false;
    if (skip !== 'canale' && this.channels.size && !this.channels.has(v.channel)) return false;
    if (skip !== 'argomento' && this.topics.size && !v.topics.some(t => this.topics.has(t))) return false;
    if (skip !== 'anno' && this.years.size && !this.years.has(v.year)) return false;
    return true;
  }

  /** Ricalcola risultati e conteggi. I conteggi di ogni filtro tengono conto di tutti gli altri. */
  recompute(resetPage = true) {
    if (resetPage) this.visibleCount = PAGE_SIZE;
    const sorted = this.videos.filter(v => this.matches(v));
    sorted.sort((a, b) => {
      if (this.sortBy === 'title') return a.title.localeCompare(b.title, 'it');
      const diff = (a.date || '').localeCompare(b.date || '');
      return this.sortBy === 'oldest' ? diff : -diff;
    });
    this.results = sorted;

    const count = (facet: Facet, values: (v: Video) => string[]) => {
      const all = new Map<string, number>();
      for (const v of this.videos) for (const x of values(v)) if (x && !all.has(x)) all.set(x, 0);
      for (const v of this.videos) if (this.matches(v, facet)) for (const x of values(v)) if (x) all.set(x, (all.get(x) || 0) + 1);
      return all;
    };

    const cats = count('categoria', v => [v.category]);
    this.options.categoria = ['teoria', 'attualita'].map(c => ({ value: c, label: CATEGORY_LABEL[c], count: cats.get(c) || 0, selected: this.category === c }));

    const fm = count('formato', v => v.formats);
    this.options.formato = [...fm.entries()].map(([f, n]) => ({ value: f, label: f, count: n, selected: this.formats.has(f) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));

    const ch = count('canale', v => this.channelOk.has(v.channel) ? [v.channel] : []);
    this.options.canale = [...ch.entries()].map(([c, n]) => ({ value: c, label: c, count: n, selected: this.channels.has(c) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));

    const tp = count('argomento', v => v.topics);
    this.options.argomento = [...tp.entries()].map(([t, n]) => ({ value: t, label: t, count: n, selected: this.topics.has(t) }))
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, 'it'));

    const yr = count('anno', v => [v.year]);
    this.options.anno = [...yr.entries()].map(([y, n]) => ({ value: y, label: y, count: n, selected: this.years.has(y) }))
      .sort((a, b) => b.value.localeCompare(a.value));

    this.writeUrl();
  }

  get visible(): Video[] { return this.results.slice(0, this.visibleCount); }
  showMore() { this.visibleCount += PAGE_SIZE; }

  get topicOptions(): Option[] {
    const q = norm(this.topicSearch);
    const list = this.options.argomento;
    return q ? list.filter(o => norm(o.label).includes(q)) : list;
  }
  get selectedTopicOptions(): Option[] { return this.topicSearch ? [] : this.options.argomento.filter(o => o.selected); }
  get unselectedTopicOptions(): Option[] { return this.topicSearch ? this.topicOptions : this.options.argomento.filter(o => !o.selected); }

  setQuery(q: string) { this.query = q; this.recompute(); this.findLists(); }

  // ---------- Liste della community nella ricerca ----------
  private communityLists: CommunityList[] | null = null;
  private listsLoading: Promise<void> | null = null;
  listResults: CommunityList[] = [];
  private async findLists() {
    const words = norm(this.query).split(/\s+/).filter(Boolean);
    if (!words.length) { this.listResults = []; return; }
    if (!this.communityLists) {
      this.listsLoading ??= this.acts.communityLists().then(l => { this.communityLists = l; }, () => { this.communityLists = []; });
      await this.listsLoading;
    }
    const now = norm(this.query).split(/\s+/).filter(Boolean);
    this.listResults = now.length ? (this.communityLists || []).filter(l => {
      const hay = norm(l.name + ' ' + (l.username || ''));
      return now.every(w => hay.includes(w));
    }).slice(0, 24) : [];
  }
  setCategory(c: Category) { this.category = this.category === c ? '' : c; this.recompute(); }
  setCategoryExact(c: Category) { this.category = c; this.recompute(); }
  private setOf(facet: Facet): Set<string> {
    return facet === 'formato' ? this.formats : facet === 'canale' ? this.channels : facet === 'argomento' ? this.topics : this.years;
  }
  facetLabel(f: string) { return FACET_LABEL[f as Facet] || f; }
  toggle(facet: 'formato' | 'canale' | 'argomento' | 'anno', value: string) {
    const set = this.setOf(facet);
    set.has(value) ? set.delete(value) : set.add(value);
    this.recompute();
  }
  clearFacet(facet: Facet) {
    if (facet === 'categoria') this.category = '';
    if (facet === 'formato') this.formats.clear();
    if (facet === 'canale') this.channels.clear();
    if (facet === 'argomento') { this.topics.clear(); this.topicSearch = ''; }
    if (facet === 'anno') this.years.clear();
    this.recompute();
  }
  setSort(s: Sort) { this.sortBy = s; this.openMenu = null; this.recompute(); }
  clearAll() {
    this.focusId = ''; this.query = ''; this.category = ''; this.formats.clear(); this.channels.clear(); this.topics.clear(); this.years.clear(); this.topicSearch = '';
    this.recompute();
  }

  facetCount(facet: Facet): number {
    if (facet === 'categoria') return this.category ? 1 : 0;
    return this.setOf(facet).size;
  }
  /** Con un solo valore il pulsante mostra il valore; con più valori mostra il numero. */
  facetValue(facet: Facet): string {
    if (facet === 'categoria') return this.category ? CATEGORY_LABEL[this.category] : '';
    const set = this.setOf(facet);
    return set.size === 1 ? [...set][0] : '';
  }
  get activeCount(): number {
    return (this.category ? 1 : 0) + this.formats.size + this.channels.size + this.topics.size + this.years.size;
  }

  get activeFilters(): ActiveFilter[] {
    const out: ActiveFilter[] = [];
    if (this.focusId) {
      const fv = this.videos.find(v => v.youtubeId === this.focusId);
      out.push({ key: 'Video', label: fv ? fv.title : this.focusId, remove: () => { this.focusId = ''; this.recompute(); } });
    }
    if (this.query) out.push({ key: 'Ricerca', label: this.query, remove: () => this.setQuery('') });
    if (this.category) out.push({ key: 'Categoria', label: CATEGORY_LABEL[this.category], remove: () => this.clearFacet('categoria') });
    this.formats.forEach(f => out.push({ key: 'Formato', label: f, remove: () => this.toggle('formato', f) }));
    this.channels.forEach(c => out.push({ key: 'Canale', label: c, remove: () => this.toggle('canale', c) }));
    this.topics.forEach(t => out.push({ key: 'Argomento', label: t, remove: () => this.toggle('argomento', t) }));
    this.years.forEach(y => out.push({ key: 'Anno', label: y, remove: () => this.toggle('anno', y) }));
    return out;
  }

  // ---------- Menu e pannello ----------

  toggleMenu(m: Facet | 'ordina', ev: Event) {
    ev.stopPropagation();
    this.openMenu = this.openMenu === m ? null : m;
    if (m === 'argomento') this.topicSearch = '';
  }
  openSheet() { this.sheetOpen = true; this.openMenu = null; document.body.style.overflow = 'hidden'; }
  closeSheet() { this.sheetOpen = false; document.body.style.overflow = ''; }

  @HostListener('document:click', ['$event'])
  onDocClick(ev: MouseEvent) {
    if (this.openMenu && !(ev.target as HTMLElement)?.closest('.app-filter')) this.openMenu = null;
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    if (this.openMenu) this.openMenu = null;
    else if (this.sheetOpen) this.closeSheet();
  }

  @HostListener('window:resize')
  onResize() {
    if (this.sheetOpen && window.innerWidth >= 640) this.closeSheet();
  }

  // ---------- URL ----------

  private readUrl() {
    const p = this.route.snapshot.queryParamMap;
    this.query = p.get('q') || ''; this.findLists();
    this.focusId = (p.get('video') || '').trim();
    const c = p.get('categoria');
    this.category = c === 'teoria' || c === 'attualita' ? c : '';
    const list = (k: string) => (p.get(k) || '').split(',').map(s => s.trim()).filter(Boolean);
    this.pendingSlugs = { formato: list('formato'), canale: list('canale'), argomento: list('argomento') };
    list('anno').forEach(y => this.years.add(y));
    const o = p.get('ordine');
    this.sortBy = o === 'oldest' || o === 'title' ? o : 'newest';
  }
  private pendingSlugs: { formato: string[]; canale: string[]; argomento: string[] } | null = null;

  private writeUrl() {
    if (this.pendingSlugs) {
      // Le etichette si conoscono solo dopo aver caricato i dati.
      const bySlug = (vals: string[]) => new Map(vals.map(v => [slug(v), v]));
      const fm = bySlug(this.options.formato.map(o => o.value));
      const tp = bySlug(this.options.argomento.map(o => o.value));
      const chn = bySlug(this.options.canale.map(o => o.value));
      this.pendingSlugs.canale.forEach(s => chn.has(s) && this.channels.add(chn.get(s)!));
      this.pendingSlugs.formato.forEach(s => fm.has(s) && this.formats.add(fm.get(s)!));
      this.pendingSlugs.argomento.forEach(s => tp.has(s) && this.topics.add(tp.get(s)!));
      this.pendingSlugs = null;
      this.recompute(false);
      return;
    }
    const queryParams: any = {
      video: this.focusId || null,
      q: this.query || null,
      categoria: this.category || null,
      formato: this.formats.size ? [...this.formats].map(slug).join(',') : null,
      canale: this.channels.size ? [...this.channels].map(slug).join(',') : null,
      argomento: this.topics.size ? [...this.topics].map(slug).join(',') : null,
      anno: this.years.size ? [...this.years].join(',') : null,
      ordine: this.sortBy !== 'newest' ? this.sortBy : null,
    };
    this.router.navigate([], { relativeTo: this.route, queryParams, replaceUrl: true });
  }

  // ---------- Video ----------

  buildEmbedUrl(url?: string): string {
    const id = youtubeId(url);
    return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1` : '';
  }
  playVideo(v: Video) { this.playingId = v.id; }
  stopVideo() { this.playingId = null; }

  // ----- token «Polymarket»: video collegati a un evento del minigioco già confermato -----
  pmByVideo = new Map<string, MgEvent>();
  pmPhrases = new Map<number, Phrase>();
  pmOpen: MgEvent | null = null;
  private async loadPolymarket() {
    try {
      this.pmByVideo = await this.minigames.confirmedByVideo();
      if (this.pmByVideo.size) this.pmPhrases = new Map((await this.minigames.phrases(true)).map(p => [p.id, p]));
    } catch { /* minigiochi non attivi: nessun token */ }
  }
  pmEvent(v: Video): MgEvent | null { return (v.youtubeId && this.pmByVideo.get(v.youtubeId)) || null; }

  /** Cuore e occhio sulla scheda: senza accesso porta alla pagina dell'account. */
  async toggleMark(v: Video, k: MarkKey) {
    if (!v.youtubeId) return;
    if (!this.auth.user()) { this.router.navigate(['/account']); return; }
    const err = await this.acts.toggle(v.youtubeId, k);
    if (err) alert(err);
  }

  opts(f: string): Option[] { return this.options[f as Facet] || []; }
  sortName(s: string): string { return SORT_LABEL[s as Sort]; }
}

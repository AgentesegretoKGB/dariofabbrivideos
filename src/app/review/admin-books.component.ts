import { Component, OnInit, computed, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { decodeEntities } from '../shared/catalog-video';

interface Evidence { t: number; text: string; }
interface Candidate {
  id: number; youtubeId: string; title: string; date: string; formats: string[];
  confidence: 'alta' | 'media' | 'bassa'; score: number;
  kind: 'fabbri' | 'altro' | 'citato'; book: string; why: string[]; evidence: Evidence[];
}
interface Book { title: string; editore: string; uscita: string; approx?: boolean; }
type Decision = { libro: string; autore?: string } | false | undefined;
interface Row extends Candidate { decision: Decision; libro: string; autore: string; }

const DAY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });
const KIND: { [k: string]: string } = { fabbri: 'Libro di Fabbri', altro: 'Libro di un altro autore', citato: 'Libro solo citato' };

/** Revisione dei video che potrebbero essere presentazioni di un libro (candidati trovati
 *  da scripts/find-book-presentations.mjs). La conferma scrive in videos.json. */
@Component({
  selector: 'app-admin-books',
  standalone: true,
  imports: [FormsModule, HttpClientModule],
  template: `
    <p class="ab-intro">
      Video che dalle trascrizioni e dalle date sembrano <strong>presentazioni di un libro</strong>. Controlla le frasi
      (il tempo apre il video in quel punto) e conferma: il video prende il formato «Presentazione libro» e il libro collegato.
      @if (generated()) { <small>Candidati calcolati il {{ day(generated()) }}.</small> }
    </p>
    @if (error()) { <p class="ab-error">{{ error() }}</p> }
    @if (last(); as l) { <p class="ab-last" role="status">{{ l }}</p> }
    <div class="ab-sub" role="tablist">
      @for (f of filters; track f.k) {
        <button type="button" role="tab" [attr.aria-selected]="filter() === f.k" [class.is-on]="filter() === f.k" (click)="filter.set(f.k)">{{ f.label }} <span>{{ countOf(f.k) }}</span></button>
      }
    </div>
    @if (loading()) { <p class="ab-note">Carico i candidati…</p> }
    @else if (!shown().length) { <p class="ab-note">{{ filter() === 'todo' ? 'Nessun video da controllare.' : 'Nessun video.' }}</p> }
    <datalist id="ab-books">@for (b of books(); track b.title) { <option [value]="b.title"></option> }</datalist>
    <ul class="ab-list">
      @for (r of shown(); track r.id) {
        <li class="ab-item">
          <a class="ab-thumb" [href]="yt(r.youtubeId, 0)" target="_blank" rel="noopener"><img [src]="'https://img.youtube.com/vi/' + r.youtubeId + '/mqdefault.jpg'" alt="" loading="lazy" /></a>
          <div class="ab-main">
            <div class="ab-head">
              <a [href]="yt(r.youtubeId, 0)" target="_blank" rel="noopener"><strong>{{ r.title }}</strong></a>
              <small>{{ day(r.date) }}@if (r.formats.length) { · {{ r.formats.join(', ') }} }</small>
              <span class="ab-tags">
                <span class="ab-conf ab-conf--{{ r.confidence }}">Probabilità {{ r.confidence }}</span>
                <span class="ab-kind">{{ kindLabel(r.kind) }}</span>
                @if (r.decision) { <span class="ab-done">Confermato: «{{ r.decision.libro }}»</span> }
                @if (r.decision === false) { <span class="ab-no">Scartato</span> }
              </span>
            </div>
            <ul class="ab-ev">
              @for (e of r.evidence; track e.t) {
                <li><a [href]="yt(r.youtubeId, e.t)" target="_blank" rel="noopener">{{ clock(e.t) }}</a> «{{ e.text }}»</li>
              }
            </ul>
            <p class="ab-why">Indizi: {{ r.why.join(' · ') }}</p>
            <div class="ab-form">
              <label>Libro<input type="text" [(ngModel)]="r.libro" list="ab-books" placeholder="Titolo del libro" /></label>
              <label>Autore<input type="text" [(ngModel)]="r.autore" placeholder="Autore" /></label>
              <button type="button" class="ab-btn" [disabled]="busy() === r.id || !r.libro.trim()" (click)="save(r, true)">{{ busy() === r.id ? '…' : 'È una presentazione' }}</button>
              <button type="button" class="ab-btn ab-btn--ghost" [disabled]="busy() === r.id" (click)="save(r, false)">Non lo è</button>
            </div>
            @if (msg()[r.id]; as m) { <p class="ab-msg" [class.is-err]="m.err">{{ m.text }}</p> }
          </div>
        </li>
      }
    </ul>
  `,
  styles: [`
    :host { display: block; }
    .ab-intro { color: var(--muted); max-width: 70ch; }
    .ab-intro small { display: block; margin-top: .25rem; }
    .ab-note { color: var(--muted); }
    .ab-last { padding: .55rem .8rem; border-radius: var(--radius-md); background: var(--surface-sunken); color: var(--ink); font-size: 14px; }
    .ab-error { color: var(--danger); }
    .ab-sub { display: inline-flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: var(--radius-md); background: var(--surface-sunken); margin-bottom: 1rem; }
    .ab-sub button { padding: .45rem .9rem; border: 0; border-radius: calc(var(--radius-md) - 2px); background: none; color: var(--muted); font: inherit; font-weight: 700; cursor: pointer; }
    .ab-sub button span { font-weight: 400; }
    .ab-sub button.is-on { background: var(--card-bg); color: var(--ink); box-shadow: var(--shadow-sm); }
    .ab-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .75rem; }
    .ab-item { display: flex; gap: 1rem; padding: .9rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); }
    .ab-thumb { flex: none; width: 180px; }
    .ab-thumb img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 6px; display: block; }
    .ab-main { flex: 1; min-width: 0; display: grid; gap: .5rem; }
    .ab-head { display: grid; gap: 2px; }
    .ab-head a { color: var(--ink); text-decoration: none; }
    .ab-head a:hover { text-decoration: underline; }
    .ab-head small { color: var(--muted); font-size: 13px; }
    .ab-tags { display: flex; flex-wrap: wrap; gap: .35rem; margin-top: .25rem; }
    .ab-tags > span { font-size: 12px; font-weight: 700; padding: 2px 8px; border-radius: 99px; background: var(--surface-sunken); color: var(--muted); }
    .ab-conf--alta { background: #dcf3e3 !important; color: #1d6b37 !important; }
    .ab-conf--media { background: #fbf0d4 !important; color: #8a6210 !important; }
    .ab-done { background: var(--ink) !important; color: #fff !important; }
    .ab-no { text-decoration: line-through; }
    .ab-ev { list-style: none; margin: 0; padding: 0; display: grid; gap: .3rem; font-size: 14px; line-height: 1.4; }
    .ab-ev a { font-variant-numeric: tabular-nums; font-weight: 700; color: var(--ink); margin-right: .25rem; }
    .ab-why { margin: 0; font-size: 12.5px; color: var(--muted); }
    .ab-form { display: flex; flex-wrap: wrap; gap: .5rem; align-items: end; }
    .ab-form label { display: grid; gap: 2px; font-size: 12px; color: var(--muted); flex: 1 1 180px; }
    .ab-form input { padding: .45rem .6rem; border: 1px solid var(--border-control); border-radius: var(--radius-md); background: var(--card-bg); color: var(--ink); font: inherit; }
    .ab-btn { padding: .5rem .95rem; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
    .ab-btn--ghost { background: var(--card-bg); color: var(--ink); border: 1px solid var(--border-control); }
    .ab-btn:disabled { opacity: .5; cursor: default; }
    .ab-msg { margin: 0; font-size: 13px; color: var(--muted); }
    .ab-msg.is-err { color: var(--danger); }
    @media (max-width: 640px) { .ab-item { flex-direction: column; } .ab-thumb { width: 100%; } .ab-form .ab-btn { flex: 1 1 auto; } }
  `]
})
export class AdminBooksComponent implements OnInit {
  /** password della Revisione, controllata di nuovo dalla funzione /api/approve-video */
  password = input.required<string>();

  constructor(private http: HttpClient) {}

  readonly filters = [
    { k: 'todo', label: 'Da decidere' },
    { k: 'yes', label: 'Confermati' },
    { k: 'no', label: 'Scartati' },
  ] as const;
  filter = signal<'todo' | 'yes' | 'no'>('todo');
  rows = signal<Row[]>([]);
  books = signal<Book[]>([]);
  generated = signal('');
  loading = signal(true);
  error = signal('');
  busy = signal<number | null>(null);
  last = signal('');
  msg = signal<{ [id: number]: { text: string; err: boolean } }>({});

  private stateOf = (r: Row) => r.decision ? 'yes' : r.decision === false ? 'no' : 'todo';
  shown = computed(() => this.rows().filter(r => this.stateOf(r) === this.filter()));
  countOf(k: string) { return this.rows().filter(r => this.stateOf(r) === k).length; }

  ngOnInit() {
    let cand: any = null, vids: any[] | null = null;
    const done = () => {
      if (!cand || !vids) return;
      const byId = new Map(vids.map(v => [v.id, v]));
      this.books.set(cand.books || []);
      this.generated.set(cand.generated || '');
      this.rows.set((cand.candidates || []).filter((c: Candidate) => byId.has(c.id)).map((c: Candidate) => {
        const v = byId.get(c.id), dec: Decision = v.presentazione;
        return {
          ...c, title: decodeEntities(v.title || c.title), formats: v.tags?.format || c.formats || [], decision: dec,
          libro: dec ? dec.libro : c.book || '',
          autore: dec ? dec.autore || '' : c.kind === 'fabbri' ? 'Dario Fabbri' : '',
        };
      }));
      this.loading.set(false);
    };
    const fail = (e: any) => { this.error.set('Non riesco a caricare i dati: ' + (e?.message || e)); this.loading.set(false); };
    this.http.get<any>('assets/presentazioni-candidati.json').subscribe({ next: d => { cand = d; done(); }, error: fail });
    this.http.get<any[]>('assets/videos.json').subscribe({ next: d => { vids = d || []; done(); }, error: fail });
  }

  save(r: Row, yes: boolean) {
    const book = yes ? { libro: r.libro.trim(), autore: r.autore.trim() } : null;
    this.busy.set(r.id);
    this.setMsg(r.id, '', false);
    this.http.post('/api/approve-video', { password: this.password(), action: 'book', video: { id: r.id }, book }).subscribe({
      next: () => {
        this.busy.set(null);
        this.rows.update(list => list.map(x => x.id === r.id ? { ...x, decision: book ? { libro: book.libro, ...(book.autore ? { autore: book.autore } : {}) } : false } : x));
        this.last.set(yes ? `«${r.title}» segnato come presentazione di «${book!.libro}»: sarà nel catalogo con il prossimo aggiornamento del sito (un paio di minuti).` : `«${r.title}» scartato.`);
      },
      error: e => { this.busy.set(null); this.setMsg(r.id, 'Errore: ' + (e?.error?.message || e?.message || 'sconosciuto'), true); },
    });
  }

  private setMsg(id: number, text: string, err: boolean) {
    this.msg.update(m => { const n = { ...m }; if (text) n[id] = { text, err }; else delete n[id]; return n; });
  }

  kindLabel(k: string) { return KIND[k] || k; }
  day(d: string) { const x = new Date(d); return d && !isNaN(x.getTime()) ? DAY.format(x) : d || 'data sconosciuta'; }
  clock(t: number) { const m = Math.floor(t / 60), s = t % 60; return `${m}:${String(s).padStart(2, '0')}`; }
  yt(id: string, t: number) { return `https://www.youtube.com/watch?v=${id}${t ? '&t=' + t + 's' : ''}`; }
}

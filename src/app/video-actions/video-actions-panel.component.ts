import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { FeedbackService } from '../feedback/feedback.service';
import { CatalogVideo } from '../shared/catalog-video';
import { MarkKey, VideoActionsService } from './video-actions.service';
import { shareLink, shareStory } from './share';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Azioni di un video, come su Letterboxd (nella pagina del video). */
@Component({
  selector: 'app-video-actions-panel',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <div class="va">
      <div class="va__inner">
        @if (view() !== 'main') {
        <header class="va__head">
          <button type="button" class="va__back" (click)="view.set('main'); msg.set('')" aria-label="Indietro">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
          </button>
          <p class="va__title">{{ view() === 'log' ? 'Recensisci o registra' : 'Aggiungi a una lista' }}</p>
        </header>
        }

        @if (view() === 'main') {
          <div class="va__bar" role="group" aria-label="Azioni sul video">
            @for (b of tops; track b.key) {
              <button type="button" [class]="'va__pill va__pill--' + b.key + (mark()[b.key] ? ' is-on' : '')"
                      [attr.aria-pressed]="mark()[b.key]" [disabled]="busy()" (click)="toggle(b.key)">
                @switch (b.key) {
                  @case ('watched') { <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z"/><circle class="pupil" cx="12" cy="12" r="3"/></svg> }
                  @case ('liked') { <svg viewBox="0 0 24 24" aria-hidden="true"><path class="fill" d="M12 20.5S3 15 3 8.8A4.8 4.8 0 0 1 12 6.1a4.8 4.8 0 0 1 9 2.7C21 15 12 20.5 12 20.5z"/></svg> }
                  @case ('watchlist') { <svg viewBox="0 0 24 24" aria-hidden="true"><circle class="fill" cx="12" cy="12" r="9"/><path class="hand" d="M12 7.5V12l3 2"/></svg> }
                }
                <span>{{ mark()[b.key] ? b.on : b.label }}</span>
              </button>
            }
            <div class="va__pill va__pill--stars" role="radiogroup" aria-label="La tua valutazione" (mouseleave)="hover.set(0)"
                 [title]="(hover() || mine()) ? starLabels[(hover() || mine()) - 1] : 'Valuta'">
              @for (s of [1,2,3,4,5]; track s) {
                <button type="button" role="radio" [class.is-on]="s <= (hover() || mine())" [attr.aria-checked]="mine() === s"
                        [attr.aria-label]="s + (s === 1 ? ' stella' : ' stelle')" [disabled]="busy()"
                        (mouseenter)="hover.set(s)" (focus)="hover.set(s)" (blur)="hover.set(0)" (click)="rate(s)">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>
                </button>
              }
            </div>
            <button type="button" class="va__pill" (click)="openLog()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg><span>Recensisci</span></button>
            <button type="button" class="va__pill" (click)="openLists()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6h12M4 12h12M4 18h8M18 15v6M15 18h6"/></svg><span>Lista</span>
              @if (inLists()) { <span class="va__badge">{{ inLists() }}</span> }</button>
            <button type="button" class="va__pill" [disabled]="sharing()" (click)="story()" title="Condividi nelle storie di Instagram">
              <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="4"/><circle class="dot" cx="17" cy="7" r=".8"/></svg>
              <span>{{ sharing() ? 'Preparo…' : 'Storia' }}</span></button>
            <button type="button" class="va__pill" (click)="share()">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 5l7 7-7 7"/><path d="M21 12H10a6 6 0 0 0-6 6v1"/></svg><span>Condividi</span></button>
          </div>
        }

        @if (view() === 'log') {
          <form class="va__card va__form" (submit)="$event.preventDefault(); saveLog()">
            <label class="va__f"><span>Visto il</span><input type="date" name="d" required [max]="maxDay" [(ngModel)]="log.watched_on" /></label>
            <div class="va__f"><span>Voto</span>
              <div class="va__stars va__stars--sm" role="radiogroup" aria-label="Voto">
                @for (s of [1,2,3,4,5]; track s) {
                  <button type="button" role="radio" [class.is-on]="s <= log.stars" [attr.aria-checked]="log.stars === s" [attr.aria-label]="s + (s === 1 ? ' stella' : ' stelle')"
                          (click)="log.stars = log.stars === s ? 0 : s">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>
                  </button>
                }
              </div>
            </div>
            <label class="va__f"><span>Recensione</span><textarea name="r" rows="5" maxlength="4000" placeholder="Aggiungi una recensione…" [(ngModel)]="log.review"></textarea></label>
            <div class="va__checks">
              <label><input type="checkbox" name="l" [(ngModel)]="log.liked" /> Mi piace</label>
              <label><input type="checkbox" name="rw" [(ngModel)]="log.rewatch" /> L’avevo già visto</label>
              @if (auth.username() && log.review.trim()) { <label><input type="checkbox" name="pub" [(ngModel)]="publish" /> Pubblica la recensione nei commenti</label> }
            </div>
            <button type="submit" class="va__save" [disabled]="busy() || !log.watched_on">{{ busy() ? 'Salvo…' : 'Salva nel diario' }}</button>
          </form>
        }

        @if (view() === 'lists') {
          <div class="va__card va__lists">
            @for (l of acts.lists(); track l.id) {
              <label class="va__li"><input type="checkbox" [checked]="l.items.includes(vid())" [disabled]="busy()" (change)="setInList(l.id, $any($event.target).checked)" />
                <span>{{ l.name }}</span><small>{{ l.items.length }} video</small></label>
            } @empty { <p class="va__empty">Non hai ancora nessuna lista.</p> }
            <form class="va__new" (submit)="$event.preventDefault(); newList()">
              <input name="n" maxlength="80" placeholder="Nuova lista" [(ngModel)]="newName" aria-label="Nome della nuova lista" />
              <button type="submit" [disabled]="busy() || !newName.trim()">Crea</button>
            </form>
            @if (acts.communityAvailable()) { <p class="va__hint">Le nuove liste sono pubbliche e si possono cercare nel catalogo. Puoi renderle private dal <a routerLink="/account">tuo profilo</a>.</p> }
          </div>
        }

        @if (msg()) { <p class="va__msg" role="status">{{ msg() }}</p> }
        @if (needLogin()) { <p class="va__msg"><a routerLink="/account">Accedi</a> per segnare, votare e creare liste.</p> }
      </div>
    </div>
  `,
  styles: [`
    .va { color: var(--ink); }
    .va__inner { display: grid; gap: 10px; }
    .va__head { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 6px 12px; border-radius: 16px; background: var(--card-bg); color: var(--ink); border: 1px solid var(--border); }
    .va__title { flex: 1; margin: 0; font-family: var(--font-head); font-weight: 700; font-size: 15px; line-height: 22px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .va__back { flex: none; width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 99px; background: var(--surface-sunken); color: var(--ink); cursor: pointer; }
    .va__back svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .va__card { background: var(--card-bg); border: 1px solid var(--border); border-radius: 16px; overflow: hidden; }
    .va__bar { display: flex; flex-wrap: wrap; gap: 8px; }
    @media (max-width: 640px) { .va__bar { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: none; margin: 0 -16px; padding: 0 16px; } .va__bar::-webkit-scrollbar { display: none; } .va__pill { flex: none; } }
    .va__pill { display: inline-flex; align-items: center; gap: 6px; height: 36px; padding: 0 14px 0 11px; border: 0; border-radius: 99px; background: var(--surface-sunken); color: var(--ink); font: 600 14px var(--font-serif); cursor: pointer; white-space: nowrap; }
    .va__pill:hover:not(:disabled):not(.va__pill--stars) { background: var(--border); }
    .va__pill:disabled { cursor: progress; opacity: .7; }
    .va__pill > svg { width: 20px; height: 20px; flex: none; fill: none; stroke: currentColor; stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round; }
    .va__pill .dot { fill: currentColor; }
    .va__pill--watched.is-on { color: var(--rv-violet, #6e6a8c); }
    .va__pill--watched.is-on .fill { fill: currentColor; }
    .va__pill--watched.is-on .pupil { fill: var(--surface-sunken); stroke: var(--surface-sunken); }
    .va__pill--liked.is-on { color: var(--rv-red, #e2523e); }
    .va__pill--liked.is-on .fill { fill: currentColor; }
    .va__pill--watchlist.is-on { color: var(--rv-violet, #6e6a8c); }
    .va__pill--watchlist.is-on .fill { fill: currentColor; }
    .va__pill--watchlist.is-on .hand { stroke: var(--surface-sunken); }
    .va__pill--stars { gap: 0; padding: 0 8px; cursor: default; }
    .va__pill--stars button { width: 26px; height: 30px; padding: 3px; border: 0; background: none; cursor: pointer; color: #c58a00; }
    .va__pill--stars svg { width: 100%; height: 100%; fill: transparent; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; }
    .va__pill--stars button.is-on svg { fill: currentColor; }
    .va__stars { display: flex; gap: 2px; }
    .va__stars button { width: 34px; height: 34px; padding: 4px; border: 0; background: none; cursor: pointer; color: #c58a00; }
    .va__stars svg { width: 100%; height: 100%; fill: transparent; stroke: currentColor; stroke-width: 1.6; stroke-linejoin: round; }
    .va__stars button.is-on svg { fill: currentColor; }
    .va__stars--sm button { width: 34px; height: 34px; }
    .va__badge { min-width: 20px; height: 20px; padding: 0 5px; border-radius: 99px; background: var(--accent-soft); color: var(--accent); font-size: 12px; font-weight: 700; display: inline-grid; place-items: center; }
    .va__msg { margin: 0; padding: 8px 12px; border-radius: 12px; background: var(--surface-sunken); font-size: 14px; }
    .va__form { display: grid; gap: 12px; padding: 14px; }
    .va__vtitle { margin: 0; font-family: var(--font-head); font-weight: 700; font-size: 18px; line-height: 23px; }
    .va__f { display: grid; gap: 6px; font-size: 13px; font-weight: 600; color: var(--subtle); }
    .va__f input, .va__f textarea { width: 100%; box-sizing: border-box; padding: 9px 11px; border: 1px solid var(--border-control); border-radius: 10px; background: var(--card-bg); color: var(--ink); font: 400 15px var(--font-serif); }
    .va__f textarea { resize: vertical; min-height: 90px; }
    .va__checks { display: grid; gap: 8px; font-size: 15px; }
    .va__checks label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .va__checks input, .va__li input { width: 18px; height: 18px; accent-color: var(--ink); }
    .va__save, .va__new button { min-height: 38px; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: 700 15px var(--font-serif); cursor: pointer; }
    .va__save:disabled, .va__new button:disabled { opacity: .45; cursor: default; }
    .va__lists { display: grid; padding: 6px 0 0; }
    .va__li { display: flex; align-items: center; gap: 12px; min-height: 44px; padding: 0 14px; border-bottom: 1px solid var(--border); cursor: pointer; font-size: 15px; }
    .va__li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .va__li small { color: var(--subtle); font-size: 13px; }
    .va__empty { margin: 0; padding: 14px 16px; color: var(--subtle); }
    .va__new { display: flex; gap: 8px; padding: 10px 14px 14px; }
    .va__new input { flex: 1; min-width: 0; padding: 0 12px; height: 38px; border: 1px solid var(--border-control); border-radius: 99px; font: 400 15px var(--font-serif); background: var(--card-bg); color: var(--ink); }
    .va__new button { padding: 0 20px; }
    .va__hint { margin: 0; padding: 0 14px 14px; font-size: 13px; color: var(--subtle); }
    .va__hint a { color: var(--ink); }
  `]
})
export class VideoActionsPanelComponent implements OnInit {
  readonly auth = inject(AuthService);
  readonly acts = inject(VideoActionsService);
  private fb = inject(FeedbackService);
  readonly video = input.required<CatalogVideo>();

  readonly tops: { key: MarkKey; label: string; on: string }[] = [
    { key: 'watched', label: 'Visto', on: 'Visto' },
    { key: 'liked', label: 'Mi piace', on: 'Ti piace' },
    { key: 'watchlist', label: 'Guarda più tardi', on: 'Guarda più tardi' },
  ];
  readonly starLabels = ['Pessimo', 'Scarso', 'Discreto', 'Buono', 'Ottimo'];

  view = signal<'main' | 'log' | 'lists'>('main');
  msg = signal('');
  busy = signal(false);
  sharing = signal(false);
  hover = signal(0);
  needLogin = signal(false);
  readonly vid = computed(() => this.video().youtubeId || '');
  readonly mark = computed(() => this.acts.mark(this.vid()));
  readonly mine = computed(() => this.fb.myRating('video', this.vid()));
  readonly inLists = computed(() => this.acts.lists().filter(l => l.items.includes(this.vid())).length);

  readonly maxDay = today();
  log = { watched_on: today(), stars: 0, review: '', rewatch: false, liked: false };
  publish = false;
  newName = '';

  ngOnInit() {
    this.fb.loadStats('video');
    if (this.auth.user() && !this.acts.loaded()) this.acts.load();
  }


  private guard(): boolean {
    if (this.auth.user()) return true;
    this.needLogin.set(true); return false;
  }
  private async run(p: Promise<string | null>, ok = '') {
    this.busy.set(true); this.msg.set('');
    const err = await p;
    this.busy.set(false);
    this.msg.set(err ?? ok);
    return !err;
  }

  toggle(k: MarkKey) { if (this.guard()) this.run(this.acts.toggle(this.vid(), k)); }
  rate(s: number) { if (this.guard()) this.run(this.acts.rate(this.vid(), this.mine() === s ? 0 : s)); }

  openLog() {
    if (!this.guard()) return;
    this.log = { watched_on: today(), stars: this.mine(), review: '', rewatch: this.mark().watched, liked: this.mark().liked };
    this.publish = false; this.msg.set(''); this.view.set('log');
  }
  async saveLog() {
    const ok = await this.run(this.acts.log(this.vid(), this.log), 'Salvato nel diario.');
    if (!ok) return;
    if (this.publish && this.log.review.trim()) {
      const err = await this.fb.addComment('video', this.vid(), this.log.review);
      if (err) { this.msg.set('Salvato nel diario, ma ' + err.charAt(0).toLowerCase() + err.slice(1)); return; }
      this.msg.set('Salvato nel diario e pubblicato nei commenti.');
    }
    this.view.set('main');
  }

  openLists() { if (!this.guard()) return; this.msg.set(''); this.view.set('lists'); }
  setInList(id: string, on: boolean) { this.run(this.acts.setInList(id, this.vid(), on)); }
  async newList() {
    if (await this.run(this.acts.createList(this.newName, this.vid()), 'Lista creata.')) this.newName = '';
  }

  async story() {
    this.sharing.set(true); this.msg.set('');
    try {
      this.msg.set(await shareStory(this.video(), { stars: this.mine(), liked: this.mark().liked, watched: this.mark().watched, username: this.auth.username() }));
    } catch (e: any) { this.msg.set('Immagine non creata: ' + (e?.message || e)); }
    this.sharing.set(false);
  }
  async share() { this.msg.set(await shareLink(this.video())); }
}

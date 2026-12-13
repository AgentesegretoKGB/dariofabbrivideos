import { AfterViewInit, Component, ElementRef, ViewChild, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { FeedbackService } from '../feedback/feedback.service';
import { CatalogVideo } from '../shared/catalog-video';
import { MarkKey, VideoActionsService } from './video-actions.service';
import { shareLink, shareStory } from './share';

const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Foglio delle azioni di un video, come su Letterboxd. */
@Component({
  selector: 'app-video-actions',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    <dialog #dlg class="va" (close)="closed.emit()" (click)="onBackdrop($event)" [attr.aria-label]="'Azioni: ' + video().title">
      <div class="va__inner">
        <header class="va__head">
          @if (view() !== 'main') {
            <button type="button" class="va__back" (click)="view.set('main'); msg.set('')" aria-label="Indietro">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
            </button>
          }
          <p class="va__title">{{ view() === 'log' ? 'Recensisci o registra' : view() === 'lists' ? 'Aggiungi a una lista' : video().title }}</p>
        </header>

        @if (view() === 'main') {
          <div class="va__card">
            <div class="va__top" role="group" aria-label="Il tuo rapporto con il video">
              @for (b of tops; track b.key) {
                <button type="button" [class]="'va__tog va__tog--' + b.key + (mark()[b.key] ? ' is-on' : '')"
                        [attr.aria-pressed]="mark()[b.key]" [disabled]="busy()" (click)="toggle(b.key)">
                  @switch (b.key) {
                    @case ('watched') { <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M3 24s8-13 21-13 21 13 21 13-8 13-21 13S3 24 3 24z"/><circle cx="24" cy="24" r="6.5"/></svg> }
                    @case ('liked') { <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 41S6 30 6 17.5A9.5 9.5 0 0 1 24 12a9.5 9.5 0 0 1 18 5.5C42 30 24 41 24 41z"/></svg> }
                    @case ('watchlist') { <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="22" cy="24" r="16"/><path d="M22 14v10l-8 6"/><circle class="va__plus" cx="36" cy="35" r="8"/><path class="va__plusx" d="M36 31v8M32 35h8"/></svg> }
                  }
                  <span>{{ mark()[b.key] ? b.on : b.label }}</span>
                </button>
              }
            </div>

            <div class="va__rate">
              <p>{{ hover() || mine() ? starLabels[(hover() || mine()) - 1] : 'Valuta' }}</p>
              <div class="va__stars" role="radiogroup" aria-label="La tua valutazione" (mouseleave)="hover.set(0)">
                @for (s of [1,2,3,4,5]; track s) {
                  <button type="button" role="radio" [class.is-on]="s <= (hover() || mine())" [attr.aria-checked]="mine() === s"
                          [attr.aria-label]="s + (s === 1 ? ' stella' : ' stelle')" [disabled]="busy()"
                          (mouseenter)="hover.set(s)" (focus)="hover.set(s)" (blur)="hover.set(0)" (click)="rate(s)">
                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>
                  </button>
                }
              </div>
            </div>

            <button type="button" class="va__row" (click)="openLog()">Recensisci o registra</button>
            <button type="button" class="va__row" (click)="openLists()">Aggiungi a una lista
              @if (inLists()) { <span class="va__badge">{{ inLists() }}</span> }</button>
            <button type="button" class="va__row" [disabled]="sharing()" (click)="story()">{{ sharing() ? 'Preparo l’immagine…' : 'Condividi nelle storie di Instagram' }}</button>
            <button type="button" class="va__row" (click)="share()">Condividi</button>
          </div>
        }

        @if (view() === 'log') {
          <form class="va__card va__form" (submit)="$event.preventDefault(); saveLog()">
            <p class="va__vtitle">{{ video().title }}</p>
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
          </div>
        }

        @if (msg()) { <p class="va__msg" role="status">{{ msg() }}</p> }
        @if (needLogin()) { <p class="va__msg"><a routerLink="/account" (click)="dlg.close()">Accedi</a> per segnare, votare e creare liste.</p> }

        <button type="button" class="va__done" (click)="dlg.close()">Fatto</button>
      </div>
    </dialog>
  `,
  styles: [`
    .va { width: min(440px, calc(100vw - 24px)); max-height: calc(100dvh - 24px); padding: 0; border: 0; background: transparent; color: var(--ink); overflow: visible; }
    .va::backdrop { background: var(--scrim); }
    .va__inner { display: grid; gap: 10px; max-height: calc(100dvh - 24px); overflow: auto; }
    .va__head { display: flex; align-items: center; gap: 8px; min-height: 48px; padding: 10px 14px; border-radius: 16px; background: var(--card-bg); color: var(--ink); box-shadow: var(--shadow-popover); }
    .va__title { flex: 1; margin: 0; font-family: var(--font-head); font-weight: 700; font-size: 17px; line-height: 22px; overflow: hidden; text-overflow: ellipsis; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }
    .va__back { flex: none; width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: 99px; background: var(--surface-sunken); color: var(--ink); cursor: pointer; }
    .va__back svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 2.2; stroke-linecap: round; stroke-linejoin: round; }
    .va__card { background: var(--card-bg); border-radius: 16px; overflow: hidden; box-shadow: var(--shadow-popover); }
    .va__top { display: grid; grid-template-columns: repeat(3, 1fr); border-bottom: 1px solid var(--border); }
    .va__tog { display: grid; justify-items: center; gap: 6px; padding: 18px 6px 14px; border: 0; background: none; color: var(--subtle); font: 600 14px var(--font-serif); cursor: pointer; }
    .va__tog svg { width: 46px; height: 46px; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
    .va__tog:hover { color: var(--ink); }
    .va__tog--watched.is-on { color: #2f8f4e; }
    .va__tog--liked.is-on { color: var(--rv-red, #e2523e); }
    .va__tog--liked.is-on svg path { fill: currentColor; }
    .va__tog--watchlist.is-on { color: var(--rv-violet, #6e6a8c); }
    .va__tog .va__plus { fill: var(--card-bg); }
    .va__tog.is-on .va__plus { fill: currentColor; }
    .va__tog.is-on .va__plusx { stroke: var(--card-bg); }
    .va__rate { display: grid; justify-items: center; gap: 4px; padding: 14px 10px 16px; border-bottom: 1px solid var(--border); }
    .va__rate p { margin: 0; font-size: 15px; color: var(--subtle); font-weight: 600; }
    .va__stars { display: flex; gap: 4px; }
    .va__stars button { width: 52px; height: 52px; padding: 4px; border: 0; background: none; cursor: pointer; color: var(--border-control); }
    .va__stars button.is-on { color: var(--rv-red, #e2523e); }
    .va__stars svg { width: 100%; height: 100%; fill: currentColor; }
    .va__stars--sm button { width: 40px; height: 40px; }
    .va__row { display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; min-height: 54px; padding: 0 16px; border: 0; border-bottom: 1px solid var(--border); background: none; color: var(--ink); font: 500 17px var(--font-serif); cursor: pointer; }
    .va__row:last-child { border-bottom: 0; }
    .va__row:hover:not(:disabled) { background: var(--surface-sunken); }
    .va__row:disabled { color: var(--subtle); cursor: progress; }
    .va__badge { min-width: 22px; height: 22px; padding: 0 6px; border-radius: 99px; background: var(--accent-soft); color: var(--accent); font-size: 13px; font-weight: 700; display: inline-grid; place-items: center; }
    .va__done { min-height: 54px; border: 0; border-radius: 16px; background: var(--card-bg); color: var(--ink); font: 700 17px var(--font-serif); cursor: pointer; box-shadow: var(--shadow-popover); }
    .va__done:hover { background: var(--surface-sunken); }
    .va__msg { margin: 0; padding: 10px 14px; border-radius: 12px; background: var(--card-bg); font-size: 14px; text-align: center; }
    .va__form { display: grid; gap: 14px; padding: 16px; }
    .va__vtitle { margin: 0; font-family: var(--font-head); font-weight: 700; font-size: 18px; line-height: 23px; }
    .va__f { display: grid; gap: 6px; font-size: 13px; font-weight: 600; color: var(--subtle); }
    .va__f input, .va__f textarea { width: 100%; box-sizing: border-box; padding: 9px 11px; border: 1px solid var(--border-control); border-radius: 10px; background: var(--card-bg); color: var(--ink); font: 400 15px var(--font-serif); }
    .va__f textarea { resize: vertical; min-height: 110px; }
    .va__checks { display: grid; gap: 8px; font-size: 15px; }
    .va__checks label { display: flex; align-items: center; gap: 8px; cursor: pointer; }
    .va__checks input, .va__li input { width: 18px; height: 18px; accent-color: var(--ink); }
    .va__save, .va__new button { min-height: 46px; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: 700 15px var(--font-serif); cursor: pointer; }
    .va__save:disabled, .va__new button:disabled { opacity: .45; cursor: default; }
    .va__lists { display: grid; padding: 6px 0 0; }
    .va__li { display: flex; align-items: center; gap: 12px; min-height: 52px; padding: 0 16px; border-bottom: 1px solid var(--border); cursor: pointer; font-size: 16px; }
    .va__li span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .va__li small { color: var(--subtle); font-size: 13px; }
    .va__empty { margin: 0; padding: 14px 16px; color: var(--subtle); }
    .va__new { display: flex; gap: 8px; padding: 12px 16px 16px; }
    .va__new input { flex: 1; min-width: 0; padding: 0 12px; height: 46px; border: 1px solid var(--border-control); border-radius: 99px; font: 400 15px var(--font-serif); background: var(--card-bg); color: var(--ink); }
    .va__new button { padding: 0 20px; }
    @media (max-width: 639px) {
      .va { width: 100vw; max-width: 100vw; margin: auto 0 0; }
      .va__inner { padding: 0 10px calc(10px + env(safe-area-inset-bottom)); }
    }
  `]
})
export class VideoActionsDialogComponent implements AfterViewInit {
  readonly auth = inject(AuthService);
  readonly acts = inject(VideoActionsService);
  private fb = inject(FeedbackService);
  readonly video = input.required<CatalogVideo>();
  readonly closed = output<void>();
  @ViewChild('dlg') dlg!: ElementRef<HTMLDialogElement>;

  readonly tops: { key: MarkKey; label: string; on: string }[] = [
    { key: 'watched', label: 'Visto', on: 'Visto' },
    { key: 'liked', label: 'Mi piace', on: 'Ti piace' },
    { key: 'watchlist', label: 'Da vedere', on: 'Da vedere' },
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

  ngAfterViewInit() {
    this.dlg.nativeElement.showModal();
    this.fb.loadStats('video');
    if (this.auth.user() && !this.acts.loaded()) this.acts.load();
  }

  onBackdrop(e: MouseEvent) { if (e.target === this.dlg.nativeElement) this.dlg.nativeElement.close(); }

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

import { Component, OnInit, computed, effect, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { VideoActionsService } from '../video-actions/video-actions.service';
import { FeedbackService, ItemType } from './feedback.service';

/** Riga compatta: stelle piene in base alla media, il numero della media e quanti voti/commenti. */
@Component({
  selector: 'app-stars-summary',
  standalone: true,
  template: `
    <span class="app-ss" [attr.aria-label]="label()">
      @if (interactive()) {
        <span class="app-ss__stars app-ss__stars--btn" role="radiogroup" aria-label="Il tuo voto" (mouseleave)="hover.set(0)">
          @for (s of [1,2,3,4,5]; track s) {
            <button type="button" role="radio" class="app-ss__b" [class.is-mine]="mine() === s" [attr.aria-checked]="mine() === s" [disabled]="busy()"
                    [attr.aria-label]="s + (s === 1 ? ' stella' : ' stelle')" [title]="mine() ? 'Il tuo voto: ' + mine() + (mine() === 1 ? ' stella' : ' stelle') : 'Vota'"
                    (mouseenter)="hover.set(s)" (focus)="hover.set(s)" (blur)="hover.set(0)" (click)="$event.preventDefault(); $event.stopPropagation(); rate(s)">
              <svg viewBox="0 0 24 24" class="app-ss__star"><defs><linearGradient [attr.id]="gid + s"><stop [attr.offset]="fill(s)" stop-color="currentColor"/><stop [attr.offset]="fill(s)" stop-color="transparent"/></linearGradient></defs>
                <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" [attr.fill]="'url(#' + gid + s + ')'" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
            </button>
          }
        </span>
      } @else {
      <span class="app-ss__stars" aria-hidden="true">
        @for (s of [1,2,3,4,5]; track s) {
          <svg viewBox="0 0 24 24" class="app-ss__star"><defs><linearGradient [attr.id]="gid + s"><stop [attr.offset]="fill(s)" stop-color="currentColor"/><stop [attr.offset]="fill(s)" stop-color="transparent"/></linearGradient></defs>
            <path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z" [attr.fill]="'url(#' + gid + s + ')'" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg>
        }
      </span>
      }
      @if (st().avg != null) {
        @if (showAvg()) { <span class="app-ss__avg">{{ avgLabel() }}</span> }
        @if (!minimal()) { <span class="app-ss__count">({{ st().ratings }})</span> }
      } @else if (!minimal()) {
        <span class="app-ss__count">Nessun voto</span>
      }
      @if (showComments() && st().comments) {
        <span class="app-ss__comments" aria-hidden="true">
          <svg viewBox="0 0 24 24" fill="none"><path d="M4 5h16v11H9l-5 4z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>{{ st().comments }}
        </span>
      }
    </span>
  `,
  styles: [`
    .app-ss { display: inline-flex; align-items: center; gap: 6px; font-size: 14px; line-height: 18px; color: var(--muted); white-space: nowrap; }
    .app-ss__stars { display: inline-flex; gap: 1px; color: #c58a00; }
    .app-ss__star { width: 16px; height: 16px; display: block; }
    .app-ss__b { position: relative; display: grid; place-items: center; padding: 3px 1px; border: 0; background: none; color: inherit; cursor: pointer; }
    .app-ss__b .app-ss__star { width: var(--ss-size, 20px); height: var(--ss-size, 20px); transition: transform .12s; }
    .app-ss__b:hover .app-ss__star { transform: scale(1.15); }
    .app-ss__b.is-mine::after { content: ''; position: absolute; left: 50%; bottom: -2px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: currentColor; }
    .app-ss__b:disabled { cursor: progress; }
    .app-ss__stars--btn { gap: 0; }
    .app-ss__avg { font-weight: 700; color: var(--ink); }
    .app-ss__comments { display: inline-flex; align-items: center; gap: 3px; margin-left: 6px; }
    .app-ss__comments svg { width: 15px; height: 15px; }
  `]
})
export class StarsSummaryComponent implements OnInit {
  private fb = inject(FeedbackService);
  readonly type = input.required<ItemType>();
  readonly itemId = input.required<string>();
  readonly showComments = input(true);
  readonly showAvg = input(true);
  /** Solo stelle e media (niente conteggio né «Nessun voto»). */
  readonly minimal = input(false);
  /** Le stelle sono pulsanti: si vota cliccando (il pallino sotto indica il proprio voto). */
  readonly interactive = input(false);
  private auth = inject(AuthService);
  private router = inject(Router);
  private acts = inject(VideoActionsService);
  readonly hover = signal(0);
  readonly busy = signal(false);
  readonly mine = computed(() => this.fb.myRating(this.type(), this.itemId()));

  constructor() {
    effect(() => { if (this.interactive() && this.auth.user()) this.fb.loadMine(this.type()); });
  }

  async rate(s: number) {
    if (!this.auth.user()) { this.router.navigate(['/account']); return; }
    if (this.busy()) return;
    this.busy.set(true);
    const stars = this.mine() === s ? 0 : s;
    // per i video passa dalle azioni: votare segna anche «visto», come su Letterboxd
    const err = this.type() === 'video' ? await this.acts.rate(this.itemId(), stars) : await this.fb.rate(this.type(), this.itemId(), stars);
    this.busy.set(false); this.hover.set(0);
    if (err) alert(err);
  }
  readonly gid = 'ssg' + Math.random().toString(36).slice(2, 8);

  readonly st = computed(() => this.fb.stats(this.type(), this.itemId()));
  readonly avgLabel = computed(() => (this.st().avg ?? 0).toLocaleString('it-IT', { minimumFractionDigits: 1, maximumFractionDigits: 1 }));
  readonly label = computed(() => {
    const s = this.st();
    const v = s.avg == null ? 'nessun voto' : `media ${this.avgLabel()} su 5, ${s.ratings} ${s.ratings === 1 ? 'voto' : 'voti'}`;
    return this.showComments() ? `${v}, ${s.comments} ${s.comments === 1 ? 'commento' : 'commenti'}` : v;
  });

  fill(s: number): string {
    const a = this.hover() || (this.st().avg ?? 0);
    return Math.round(Math.max(0, Math.min(1, a - (s - 1))) * 100) + '%';
  }

  ngOnInit() { this.fb.loadStats(this.type()); }
}

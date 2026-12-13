import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { MinigameService } from '../minigames/minigame.service';
import { norm } from '../shared/catalog-video';
import { CommunityList, VideoActionsService } from '../video-actions/video-actions.service';

const DAY = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric' });

/** Revisione delle liste create dalla community: nasconderle o rimostrarle al pubblico. Solo amministratori. */
@Component({
  selector: 'app-admin-lists',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    @if (checking()) {
      <p>Controllo l'accesso…</p>
    } @else if (!auth.user()) {
      <p class="al-note">Per gestire le liste <a routerLink="/account">accedi</a> con il tuo account da amministratore.</p>
    } @else if (!admin()) {
      <p class="al-note">Il tuo account non è amministratore.</p>
    } @else {
      @if (error()) { <p class="al-error">{{ error() }}</p> }
      <div class="al-bar">
        <input type="search" [(ngModel)]="q" placeholder="Cerca per nome o utente" aria-label="Cerca tra le liste" />
        <div class="al-sub" role="tablist">
          @for (f of filters; track f.k) {
            <button type="button" role="tab" [attr.aria-selected]="filter() === f.k" [class.is-on]="filter() === f.k" (click)="filter.set(f.k)">{{ f.label }} <span>{{ countOf(f.k) }}</span></button>
          }
        </div>
      </div>
      @if (loading()) { <p class="al-note">Carico le liste…</p> }
      @else if (!shown().length) { <p class="al-note">Nessuna lista.</p> }
      <ul class="al-list">
        @for (l of shown(); track l.id) {
          <li class="al-item" [class.is-hidden]="l.hidden">
            <span class="al-mosaic" aria-hidden="true">
              @for (id of l.items.slice(0, 4); track id) { <img [src]="'https://img.youtube.com/vi/' + id + '/default.jpg'" alt="" loading="lazy" /> }
            </span>
            <div class="al-main">
              <a [routerLink]="['/lista', l.id]"><strong>{{ l.name }}</strong></a>
              <small>&#64;{{ l.username || 'utente' }} · {{ l.items.length }} video · {{ day(l.created_at) }}
                @if (l.hidden) { · <em class="al-flag">nascosta al pubblico</em> }</small>
            </div>
            <button type="button" class="al-btn" [class.al-btn--ghost]="l.hidden" [disabled]="busy() === l.id" (click)="toggle(l)">
              {{ busy() === l.id ? '…' : l.hidden ? 'Mostra al pubblico' : 'Nascondi al pubblico' }}
            </button>
          </li>
        }
      </ul>
    }
  `,
  styles: [`
    :host { display: block; }
    .al-note { color: var(--muted); }
    .al-note a { color: var(--ink); font-weight: 700; }
    .al-error { color: var(--danger); }
    .al-bar { display: flex; flex-wrap: wrap; gap: .75rem; align-items: center; margin-bottom: 1rem; }
    .al-bar input { flex: 1 1 220px; min-width: 0; padding: .55rem .75rem; border: 1px solid var(--border-control); border-radius: var(--radius-md); background: var(--card-bg); color: var(--ink); font: inherit; }
    .al-sub { display: inline-flex; gap: 2px; padding: 3px; border-radius: var(--radius-md); background: var(--surface-sunken); }
    .al-sub button { padding: .45rem .9rem; border: 0; border-radius: calc(var(--radius-md) - 2px); background: none; color: var(--muted); font: inherit; font-weight: 700; cursor: pointer; }
    .al-sub button span { font-weight: 400; }
    .al-sub button.is-on { background: var(--card-bg); color: var(--ink); box-shadow: var(--shadow-sm); }
    .al-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: .5rem; }
    .al-item { display: flex; align-items: center; gap: .75rem; padding: .6rem .75rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); }
    .al-item.is-hidden { background: var(--surface-sunken); }
    .al-item.is-hidden .al-mosaic { opacity: .5; }
    .al-mosaic { flex: none; width: 88px; aspect-ratio: 16 / 9; display: grid; grid-template-columns: 1fr 1fr; gap: 1px; border-radius: 6px; overflow: hidden; background: var(--surface-sunken); }
    .al-mosaic img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .al-main { flex: 1; min-width: 0; display: grid; gap: 2px; }
    .al-main a { color: var(--ink); text-decoration: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .al-main a:hover { text-decoration: underline; }
    .al-main small { color: var(--muted); font-size: 13px; }
    .al-flag { color: var(--danger); font-style: normal; font-weight: 700; }
    .al-btn { flex: none; padding: .45rem .9rem; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; }
    .al-btn--ghost { background: var(--card-bg); color: var(--ink); border: 1px solid var(--border-control); }
    .al-btn:disabled { opacity: .5; }
    @media (max-width: 560px) { .al-item { flex-wrap: wrap; } .al-btn { width: 100%; } }
  `]
})
export class AdminListsComponent implements OnInit {
  readonly auth = inject(AuthService);
  private mg = inject(MinigameService);
  private acts = inject(VideoActionsService);

  checking = signal(true);
  admin = signal(false);
  loading = signal(false);
  error = signal('');
  busy = signal('');
  lists = signal<CommunityList[]>([]);
  filter = signal<'all' | 'visible' | 'hidden'>('all');
  private query = signal('');
  get q() { return this.query(); }
  set q(v: string) { this.query.set(v); }

  readonly filters = [
    { k: 'all' as const, label: 'Tutte' }, { k: 'visible' as const, label: 'Visibili' }, { k: 'hidden' as const, label: 'Nascoste' },
  ];

  readonly shown = computed(() => {
    const words = norm(this.query()).split(/\s+/).filter(Boolean);
    const f = this.filter();
    return this.lists().filter(l =>
      (f === 'all' || (f === 'hidden' ? l.hidden : !l.hidden)) &&
      words.every(w => norm(l.name + ' ' + (l.username || '')).includes(w)));
  });

  countOf(k: 'all' | 'visible' | 'hidden') {
    const l = this.lists();
    return k === 'all' ? l.length : l.filter(x => (k === 'hidden') === x.hidden).length;
  }

  async ngOnInit() {
    try {
      await new Promise<void>(r => { const t = setInterval(() => { if (this.auth.ready()) { clearInterval(t); r(); } }, 50); });
      this.admin.set(await this.mg.isAdmin());
      if (this.admin()) await this.reload();
    } catch (e: any) { this.error.set(e?.message || String(e)); }
    this.checking.set(false);
  }

  async reload() {
    this.loading.set(true); this.error.set('');
    try { this.lists.set(await this.acts.communityLists(true)); }
    catch (e: any) { this.error.set(e?.message || String(e)); }
    this.loading.set(false);
  }

  async toggle(l: CommunityList) {
    const hidden = !l.hidden;
    if (hidden && !confirm(`Nascondere al pubblico la lista «${l.name}» di @${l.username || 'utente'}? Chi l'ha creata continuerà a vederla.`)) return;
    this.busy.set(l.id); this.error.set('');
    const err = await this.acts.setHidden(l.id, hidden);
    this.busy.set('');
    if (err) { this.error.set(err); return; }
    this.lists.update(ls => ls.map(x => x.id === l.id ? { ...x, hidden } : x));
  }

  day(s: string) { const d = new Date(s); return isNaN(d.getTime()) ? '' : DAY.format(d); }
}

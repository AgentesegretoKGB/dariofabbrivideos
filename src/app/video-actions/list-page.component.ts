import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { CatalogVideo, toCatalogVideo } from '../shared/catalog-video';
import { BackButtonComponent } from '../shared/back-button.component';
import { CommunityList, VideoActionsService } from './video-actions.service';

/** Pagina di una lista della community: nome, autore e i suoi video. */
@Component({
  selector: 'app-list-page',
  standalone: true,
  imports: [HttpClientModule, RouterLink, BackButtonComponent],
  template: `
    <app-back to="/" label="Torna al catalogo" />
    @if (loading()) {
      <p class="lp-note">Un momento…</p>
    } @else if (error()) {
      <p class="lp-note">{{ error() }}</p>
    } @else if (list(); as l) {
      <header class="lp__head">
        <p class="lp__kicker">Lista</p>
        <h1 class="lp__title">{{ l.name }}</h1>
        <p class="lp__meta">@if (l.username) { di &#64;{{ l.username }} · }{{ l.items.length }} video</p>
        @if (l.hidden) { <p class="lp__flag">Nascosta al pubblico dalla revisione.</p> }
        @else if (l.is_public === false) { <p class="lp__flag">Lista privata: la vedi solo tu.</p> }
      </header>
      @if (!l.items.length) { <p class="lp-note">Questa lista è vuota.</p> }
      <ul class="lp__grid">
        @for (id of l.items; track id) {
          <li><a class="lp__card" [routerLink]="['/video', id]">
            <img [src]="'https://img.youtube.com/vi/' + id + '/mqdefault.jpg'" alt="" loading="lazy" />
            <span>{{ title(id) }}</span>
          </a></li>
        }
      </ul>
    } @else {
      <p class="lp-note">Lista non trovata.</p>
    }
  `,
  styles: [`
    :host { display: block; max-width: 1100px; margin: 0 auto; padding: 0 16px 48px; }
    .lp-note { color: var(--subtle); font-size: 15px; }
    .lp__head { margin: 12px 0 20px; }
    .lp__kicker { margin: 0; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--subtle); }
    .lp__title { margin: 4px 0 6px; font-family: var(--font-head); font-weight: 800; font-size: clamp(26px, 5vw, 38px); line-height: 1.1; overflow-wrap: anywhere; }
    .lp__meta { margin: 0; color: var(--subtle); font-size: 15px; }
    .lp__flag { display: inline-block; margin: 10px 0 0; padding: 4px 12px; border-radius: 99px; background: var(--surface-sunken); font-size: 14px; }
    .lp__grid { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(200px, 1fr)); gap: 16px; }
    .lp__card { display: grid; gap: 8px; color: var(--ink); text-decoration: none; font-weight: 600; font-size: 15px; line-height: 20px; }
    .lp__card img { width: 100%; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 10px; background: var(--surface-sunken); }
    .lp__card span { display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
    .lp__card:hover span { text-decoration: underline; }
  `]
})
export class ListPageComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private auth = inject(AuthService);
  private acts = inject(VideoActionsService);
  list = signal<CommunityList | null>(null);
  loading = signal(true);
  error = signal('');
  private videos = signal<Map<string, CatalogVideo>>(new Map());

  ngOnInit() {
    this.http.get<any[]>('assets/videos.json').subscribe(d => {
      const m = new Map<string, CatalogVideo>();
      for (const v of d.map(x => toCatalogVideo(x))) if (v.youtubeId && v.title) m.set(v.youtubeId, v);
      this.videos.set(m);
    });
    this.route.paramMap.subscribe(async p => {
      this.loading.set(true); this.error.set('');
      try {
        // aspetta la sessione, così chi ha creato la lista (o un amministratore) la vede anche se privata o nascosta
        await new Promise<void>(r => { const t = setInterval(() => { if (this.auth.ready()) { clearInterval(t); r(); } }, 50); });
        const l = await this.acts.getList(p.get('id') || '');
        this.list.set(l);
        if (l) document.title = l.name + ' — Liste — Dario Fabbri';
      } catch (e: any) { this.error.set(e?.message || String(e)); }
      this.loading.set(false);
    });
  }

  title(id: string) { return this.videos().get(id)?.title || 'Video ' + id; }
}

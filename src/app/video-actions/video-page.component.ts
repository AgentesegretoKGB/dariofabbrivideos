import { Component, OnInit, inject, signal } from '@angular/core';
import { HttpClient, HttpClientModule } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { CatalogVideo, toCatalogVideo } from '../shared/catalog-video';
import { SafeUrlPipe } from '../catalog/safe-url.pipe';
import { BackButtonComponent } from '../shared/back-button.component';
import { StarsSummaryComponent } from '../feedback/stars-summary.component';
import { FeedbackPanelComponent } from '../feedback/feedback-panel.component';
import { VideoActionsPanelComponent } from './video-actions-panel.component';

/** Pagina di un video: player, tutte le azioni (come su Letterboxd) e sotto i commenti. */
@Component({
  selector: 'app-video-page',
  standalone: true,
  imports: [HttpClientModule, SafeUrlPipe, BackButtonComponent, StarsSummaryComponent, FeedbackPanelComponent, VideoActionsPanelComponent],
  template: `
    <app-back to="/" label="Torna al catalogo" />
    @if (loading()) {
      <p class="vp-note">Un momento…</p>
    } @else if (video(); as v) {
      <article class="vp">
        <div class="vp__player">
          @if (playing()) {
            <iframe referrerpolicy="strict-origin-when-cross-origin" [src]="embed(v) | safeUrl" allowfullscreen allow="autoplay; encrypted-media" [title]="v.title"></iframe>
          } @else {
            <button type="button" class="vp__poster" (click)="playing.set(true)" [attr.aria-label]="'Riproduci ' + v.title">
              @if (v.poster) { <img [src]="v.poster" alt="" decoding="async" /> }
              <span class="vp__play" aria-hidden="true">▶</span>
              <span class="vp__yt">Premendo play il video viene caricato da YouTube</span>
            </button>
          }
        </div>
        <h1 class="vp__title">{{ v.title }}</h1>
        <p class="vp__meta">{{ meta(v) }}</p>
        @if (v.book; as b) { <p class="vp__book">Presentazione del libro <cite>«{{ b.libro }}»</cite>@if (b.autore) { di {{ b.autore }} }</p> }
        <div class="vp__avg"><app-stars-summary type="video" [itemId]="v.youtubeId!" [showComments]="false" [minimal]="true" [interactive]="true" /></div>

        <app-video-actions-panel [video]="v" />

        <app-feedback type="video" [itemId]="v.youtubeId!" [showRating]="false" />
      </article>
    } @else {
      <p class="vp-note">Video non trovato.</p>
    }
  `,
  styles: [`
    .vp { max-width: 760px; margin: 0 auto var(--space-8, 48px); display: grid; gap: 14px; }
    .vp__book { margin: 4px 0 0; color: var(--muted); font-size: 14px; }
    .vp__book cite { font-style: normal; font-weight: 700; color: var(--ink); }
    .vp-note { text-align: center; color: var(--subtle); margin: 40px 0; }
    .vp__yt { position: absolute; left: 0; right: 0; bottom: 0; padding: 18px 12px 8px; background: linear-gradient(transparent, rgba(0,0,0,.6)); color: rgba(255,255,255,.85); font-size: 12px; text-align: center; pointer-events: none; }
    .vp__player { position: relative; aspect-ratio: 16 / 9; border-radius: 14px; overflow: hidden; background: #141212; }
    .vp__player iframe, .vp__poster { position: absolute; inset: 0; width: 100%; height: 100%; border: 0; }
    .vp__poster { padding: 0; background: #141212; cursor: pointer; }
    .vp__poster img { width: 100%; height: 100%; object-fit: cover; display: block; }
    .vp__play { position: absolute; left: 50%; top: 50%; width: 68px; height: 68px; margin: -34px 0 0 -34px; display: grid; place-items: center; border-radius: 99px; background: #141212; color: #fff; font-size: 24px; padding-left: 4px; box-sizing: border-box; }
    .vp__title { margin: 6px 0 0; font-family: var(--font-head); font-weight: 700; font-size: clamp(24px, 3.4vw, 34px); line-height: 1.15; letter-spacing: -0.01em; }
    .vp__meta { margin: 0; color: var(--subtle); font-size: 15px; }
    .vp__avg { margin-bottom: 4px; --ss-size: 26px; }
    .vp__h { margin: 18px 0 0; font-family: var(--font-head); font-weight: 800; font-size: 24px; }
  `]
})
export class VideoPageComponent implements OnInit {
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  video = signal<CatalogVideo | null>(null);
  loading = signal(true);
  playing = signal(false);

  ngOnInit() {
    this.route.paramMap.subscribe(p => {
      const id = p.get('id') || '';
      this.loading.set(true); this.playing.set(false);
      this.http.get<any[]>('assets/videos.json').subscribe({
        next: d => {
          const v = d.map(x => toCatalogVideo(x)).find(x => x.youtubeId === id && x.title) || null;
          this.video.set(v); this.loading.set(false);
          if (v) document.title = v.title + ' — Dario Fabbri';
        },
        error: () => { this.video.set(null); this.loading.set(false); },
      });
    });
  }

  meta(v: CatalogVideo) { return [v.channel, v.formats.join(', '), v.dateLabel].filter(Boolean).join(' · '); }
  embed(v: CatalogVideo) { return `https://www.youtube-nocookie.com/embed/${v.youtubeId}?autoplay=1&rel=0&modestbranding=1`; }
}

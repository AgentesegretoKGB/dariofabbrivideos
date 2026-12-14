import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { PrivacyService } from '../account/privacy.service';

/** Pagina del link «disiscriviti» nelle email di aggiornamento. */
@Component({
  selector: 'app-unsubscribe',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="un">
      <h1 class="un__title">Aggiornamenti via email</h1>
      @if (state() === 'done') {
        <p>Fatto: non riceverai più gli aggiornamenti via email. Se cambi idea puoi riattivarli dal <a routerLink="/account">tuo profilo</a>.</p>
      } @else if (state() === 'gone') {
        <p>Questo indirizzo non risulta più iscritto: non riceverai altre email.</p>
      } @else if (state() === 'bad') {
        <p>Il link non è valido. Puoi gestire l'iscrizione dal <a routerLink="/account">tuo profilo</a>.</p>
      } @else {
        <p>Vuoi smettere di ricevere gli aggiornamenti di Fabbricatalogo via email?</p>
        <button type="button" class="un__btn" [disabled]="state() === 'busy'" (click)="confirm()">{{ state() === 'busy' ? 'Un momento…' : 'Sì, disiscrivimi' }}</button>
        @if (error()) { <p class="un__err" role="alert">{{ error() }}</p> }
      }
      <p class="un__home"><a routerLink="/">Vai al catalogo</a></p>
    </section>
  `,
  styles: [`
    .un { max-width: 560px; margin: 48px auto; padding: 0 16px; font-size: 16px; line-height: 1.55; }
    .un__title { margin: 0 0 12px; font-family: var(--font-head); font-weight: 800; font-size: 30px; }
    .un a { color: var(--ink); }
    .un__btn { height: 44px; padding: 0 22px; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: 700 15px var(--font-serif); cursor: pointer; }
    .un__btn:disabled { opacity: .5; }
    .un__err { color: var(--danger, #a12a1f); }
    .un__home { margin-top: 24px; font-size: 14px; }
  `]
})
export class UnsubscribeComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private pv = inject(PrivacyService);
  state = signal<'ask' | 'busy' | 'done' | 'gone' | 'bad'>('ask');
  error = signal('');
  private token = '';

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('t') || '';
    if (!/^[0-9a-f-]{36}$/i.test(this.token)) this.state.set('bad');
  }

  async confirm() {
    this.state.set('busy'); this.error.set('');
    try { this.state.set((await this.pv.unsubscribeToken(this.token)) ? 'done' : 'gone'); }
    catch (e: any) { this.state.set('ask'); this.error.set('Non ci sono riuscito: ' + (e?.message || e)); }
  }
}

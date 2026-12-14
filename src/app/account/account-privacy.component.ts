import { Component, OnInit, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { PrivacyService } from './privacy.service';

/** Nel profilo: iscrizione agli aggiornamenti via email, informativa ed eliminazione dell'account. */
@Component({
  selector: 'app-account-privacy',
  standalone: true,
  imports: [RouterLink],
  template: `
    <section class="ap" aria-labelledby="ap-h">
      <h2 id="ap-h" class="ap__h">Email e privacy</h2>
      @if (sub() !== null) {
        <label class="ap__row">
          <input type="checkbox" [checked]="sub()" [disabled]="busy()" (change)="toggle($any($event.target))" />
          <span><strong>Aggiornamenti via email</strong><small>Ogni tanto: novità del sito, nuovi video, eventi. Puoi disiscriverti quando vuoi, anche dal link in fondo a ogni email.</small></span>
        </label>
      }
      <p class="ap__links"><a routerLink="/privacy">Informativa privacy e cookie</a></p>
      <div class="ap__danger">
        <div><strong>Elimina account</strong><small>Cancella per sempre il tuo account e tutti i tuoi dati: username, commenti, voti, video segnati, recensioni e liste.</small></div>
        <button type="button" class="ap__del" [disabled]="busy()" (click)="del()">Elimina account</button>
      </div>
      @if (msg()) { <p class="ap__msg" role="status">{{ msg() }}</p> }
    </section>
  `,
  styles: [`
    .ap { margin: var(--space-6, 32px) 0; }
    .ap__h { margin: 0 0 12px; font-family: var(--font-head); font-weight: 800; font-size: 26px; }
    .ap__row { display: flex; gap: 12px; align-items: flex-start; padding: 14px 16px; border: 1px solid var(--border); border-radius: 12px; background: var(--card-bg); cursor: pointer; }
    .ap__row input { flex: none; width: 20px; height: 20px; margin: 2px 0 0; accent-color: var(--ink); }
    .ap__row span, .ap__danger > div { display: grid; gap: 3px; }
    .ap__row small, .ap__danger small { color: var(--subtle); font-size: 14px; line-height: 19px; }
    .ap__links { margin: 12px 0; font-size: 15px; }
    .ap__links a { color: var(--ink); font-weight: 600; }
    .ap__danger { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between; padding: 14px 16px; border: 1px solid var(--border); border-radius: 12px; }
    .ap__danger > div { flex: 1 1 260px; }
    .ap__del { flex: none; height: 40px; padding: 0 18px; border: 1px solid var(--danger, #a12a1f); border-radius: 99px; background: none; color: var(--danger, #a12a1f); font: 700 14px var(--font-serif); cursor: pointer; }
    .ap__del:hover:not(:disabled) { background: var(--danger, #a12a1f); color: #fff; }
    .ap__del:disabled { opacity: .5; cursor: progress; }
    .ap__msg { margin: 10px 0 0; color: var(--subtle); font-size: 14px; }
  `]
})
export class AccountPrivacyComponent implements OnInit {
  private pv = inject(PrivacyService);
  sub = signal<boolean | null>(null);
  busy = signal(false);
  msg = signal('');

  async ngOnInit() {
    try { this.sub.set(await this.pv.subscribed()); } catch (e: any) { this.msg.set(e?.message || String(e)); }
  }

  async toggle(el: HTMLInputElement) {
    const on = el.checked;
    this.busy.set(true); this.msg.set('');
    const err = await this.pv.setSubscribed(on);
    this.busy.set(false);
    if (err) { this.msg.set(err); el.checked = !on; return; }
    this.sub.set(on);
    this.msg.set(on ? 'Iscrizione fatta: riceverai gli aggiornamenti via email.' : 'Non riceverai più aggiornamenti via email.');
  }

  async del() {
    const ok = prompt('Stai per cancellare per sempre il tuo account e tutti i tuoi dati (commenti, voti, video segnati, recensioni, liste).\n\nPer confermare scrivi ELIMINA');
    if (ok == null) return;
    if (ok.trim().toUpperCase() !== 'ELIMINA') { this.msg.set('Account non eliminato: per confermare bisogna scrivere ELIMINA.'); return; }
    this.busy.set(true); this.msg.set('');
    const err = await this.pv.deleteAccount();
    this.busy.set(false);
    if (err) { this.msg.set('Account non eliminato: ' + err); return; }
    alert('Il tuo account e tutti i tuoi dati sono stati cancellati.');
    location.assign('/');
  }
}

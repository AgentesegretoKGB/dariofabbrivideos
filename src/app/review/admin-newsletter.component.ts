import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../auth/auth.service';
import { MinigameService } from '../minigames/minigame.service';
import { PrivacyService } from '../account/privacy.service';

const WHEN = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });

/** Revisione → Email: scrive e invia un aggiornamento a chi si è iscritto dal profilo. Solo amministratori. */
@Component({
  selector: 'app-admin-newsletter',
  standalone: true,
  imports: [FormsModule, RouterLink],
  template: `
    @if (checking()) {
      <p>Controllo l'accesso…</p>
    } @else if (!auth.user()) {
      <p class="an-note">Per inviare aggiornamenti <a routerLink="/account">accedi</a> con il tuo account da amministratore.</p>
    } @else if (!admin()) {
      <p class="an-note">Il tuo account non è amministratore.</p>
    } @else if (count() === null) {
      <p class="an-note">L'invio di email non è ancora attivo: va eseguito <code>supabase/privacy-newsletter.sql</code> su Supabase.</p>
    } @else {
      <p class="an-count"><strong>{{ count() }}</strong> {{ count() === 1 ? 'persona iscritta' : 'persone iscritte' }} agli aggiornamenti.
        <span>Ricevono l'email solo gli utenti che l'hanno attivata dal proprio profilo.</span></p>
      <form class="an-form" (submit)="$event.preventDefault(); send(false)">
        <label><span>Oggetto</span><input name="s" maxlength="150" [(ngModel)]="subject" placeholder="Es. Nuovi video di dicembre" /></label>
        <label><span>Messaggio</span><textarea name="b" rows="10" maxlength="20000" [(ngModel)]="body"
          placeholder="Scrivi qui il testo. Lascia una riga vuota per andare a capo con un nuovo paragrafo. I link (https://…) diventano cliccabili."></textarea></label>
        <p class="an-hint">Ogni email inizia con «Ciao &#64;username,» e finisce con il pulsante «Apri il catalogo» e il link per disiscriversi.</p>
        <div class="an-actions">
          <button type="button" class="an-btn an-btn--ghost" [disabled]="busy() || !ready()" (click)="send(true)">Invia una prova a me</button>
          <button type="submit" class="an-btn" [disabled]="busy() || !ready() || !count()">{{ busy() ? 'Invio…' : 'Invia a ' + count() + (count() === 1 ? ' iscritto' : ' iscritti') }}</button>
        </div>
        @if (msg()) { <p class="an-msg" [class.is-error]="isError()" role="status">{{ msg() }}</p> }
      </form>
      @if (log().length) {
        <h3 class="an-h">Inviati</h3>
        <ul class="an-log">
          @for (l of log(); track l.id) { <li><strong>{{ l.subject }}</strong><small>{{ when(l.created_at) }} · {{ l.recipients }} destinatari</small></li> }
        </ul>
      }
    }
  `,
  styles: [`
    :host { display: block; }
    .an-note { color: var(--muted); }
    .an-note a { color: var(--ink); font-weight: 700; }
    .an-count { margin: 0 0 1rem; }
    .an-count span { display: block; color: var(--muted); font-size: 14px; }
    .an-form { display: grid; gap: .75rem; padding: 1rem; background: var(--card-bg); border: 1px solid var(--border-control); border-radius: var(--radius-md); }
    .an-form label { display: grid; gap: 4px; font-size: 14px; font-weight: 700; }
    .an-form input, .an-form textarea { padding: .6rem .7rem; border: 1px solid var(--border-control); border-radius: var(--radius-md); background: var(--card-bg); color: var(--ink); font: inherit; font-weight: 400; }
    .an-form textarea { resize: vertical; line-height: 1.5; }
    .an-hint { margin: 0; color: var(--muted); font-size: 13px; }
    .an-actions { display: flex; flex-wrap: wrap; gap: .6rem; justify-content: flex-end; }
    .an-btn { padding: .6rem 1.1rem; border: 0; border-radius: 99px; background: var(--ink); color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
    .an-btn--ghost { background: var(--surface-sunken); color: var(--ink); }
    .an-btn:disabled { opacity: .5; cursor: default; }
    .an-msg { margin: 0; color: #1d7a3a; font-size: 14px; }
    .an-msg.is-error { color: var(--danger); }
    .an-h { margin: 1.5rem 0 .5rem; }
    .an-log { list-style: none; margin: 0; padding: 0; display: grid; gap: .4rem; }
    .an-log li { display: grid; padding: .6rem .8rem; background: var(--card-bg); border: 1px solid var(--border); border-radius: var(--radius-md); }
    .an-log small { color: var(--muted); }
  `]
})
export class AdminNewsletterComponent implements OnInit {
  readonly auth = inject(AuthService);
  private mg = inject(MinigameService);
  private pv = inject(PrivacyService);

  checking = signal(true);
  admin = signal(false);
  count = signal<number | null>(null);
  log = signal<{ id: number; subject: string; recipients: number; created_at: string }[]>([]);
  busy = signal(false);
  msg = signal('');
  isError = signal(false);
  subject = '';
  body = '';

  async ngOnInit() {
    try {
      await new Promise<void>(r => { const t = setInterval(() => { if (this.auth.ready()) { clearInterval(t); r(); } }, 50); });
      this.admin.set(await this.mg.isAdmin());
      if (this.admin()) { this.count.set(await this.pv.subscriberCount()); this.log.set(await this.pv.log()); }
    } catch (e: any) { this.say(e?.message || String(e), true); }
    this.checking.set(false);
  }

  ready() { return !!this.subject.trim() && !!this.body.trim(); }
  private say(m: string, err = false) { this.msg.set(m); this.isError.set(err); }

  async send(test: boolean) {
    if (!this.ready()) return;
    if (!test && !confirm(`Inviare «${this.subject.trim()}» a ${this.count()} ${this.count() === 1 ? 'iscritto' : 'iscritti'}? L'invio non si può annullare.`)) return;
    this.busy.set(true); this.say('');
    try {
      const r = await this.pv.send(this.subject.trim(), this.body.trim(), test);
      if (test) this.say(r.sent ? 'Prova inviata al tuo indirizzo email.' : r.message || 'Prova non inviata.', !r.sent);
      else {
        this.say(`Inviata a ${r.sent} ${r.sent === 1 ? 'iscritto' : 'iscritti'}` + (r.failed ? `, ${r.failed} non riuscite. ${r.message}` : '.'), !!r.failed);
        if (r.sent) { this.subject = ''; this.body = ''; this.log.set(await this.pv.log()); }
      }
    } catch (e: any) { this.say(e?.message || String(e), true); }
    this.busy.set(false);
  }

  when(s: string) { const d = new Date(s); return isNaN(d.getTime()) ? '' : WHEN.format(d); }
}

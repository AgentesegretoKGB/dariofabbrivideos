import { Component, OnInit } from '@angular/core';
import { RouterLink } from '@angular/router';
import { BackButtonComponent } from '../shared/back-button.component';

// Titolare: quando c'è, scrivere qui nome e cognome (il GDPR chiede l'identità del titolare).
const TITOLARE = '';
const CONTATTO = 'dariofabbri.catalogovideo@gmail.com';
const AGGIORNATA = '14 dicembre 2026';

/** Informativa privacy e cookie (art. 13 GDPR). */
@Component({
  selector: 'app-privacy',
  standalone: true,
  imports: [RouterLink, BackButtonComponent],
  template: `
    <app-back to="/" label="Torna al catalogo" />
    <article class="lg">
      <p class="lg__kicker">Informativa</p>
      <h1 class="lg__title">Privacy e cookie</h1>
      <p class="lg__date">Ultimo aggiornamento: {{ aggiornata }}</p>

      <p>Questa pagina spiega quali dati personali raccoglie <strong>Fabbricatalogo</strong> (www.catalogovideodariofabbri.it), perché lo fa e quali diritti hai. In breve: <strong>non usiamo cookie di profilazione né pubblicità</strong>, e raccogliamo solo quello che serve per far funzionare il tuo account e le funzioni che scegli di usare.</p>

      <h2>1. Chi è il titolare</h2>
      <p>Il titolare del trattamento è @if (titolare) { <strong>{{ titolare }}</strong>, gestore di Fabbricatalogo } @else { <strong>il gestore di Fabbricatalogo</strong> }. Per qualsiasi domanda o richiesta sui tuoi dati scrivi a <a [href]="'mailto:' + contatto"><strong>{{ contatto }}</strong></a>.</p>

      <h2>2. Quali dati raccogliamo</h2>
      <h3>Se navighi senza account</h3>
      <ul>
        <li><strong>Dati tecnici</strong>: come ogni sito, i server che lo ospitano (Vercel) registrano per breve tempo l'indirizzo IP e i dati tecnici delle richieste, per sicurezza e funzionamento.</li>
        <li><strong>Misura della velocità</strong>: usiamo Vercel Speed Insights, che misura i tempi di caricamento delle pagine in forma aggregata, <strong>senza cookie</strong> e senza identificarti.</li>
      </ul>
      <h3>Se crei un account</h3>
      <ul>
        <li><strong>Dati di accesso</strong>: il tuo indirizzo email; se entri con Google, anche nome e immagine del profilo che Google ci comunica.</li>
        <li><strong>Username</strong> che scegli: è <strong>pubblico</strong>.</li>
        <li><strong>Commenti e risposte</strong>: pubblici, con il tuo username.</li>
        <li><strong>Voti a stelle</strong>: compaiono pubblicamente solo come media e numero di voti, senza il tuo nome.</li>
        <li><strong>Video segnati</strong> (visto, mi piace, guarda più tardi) e <strong>recensioni del diario</strong>: li vedi solo tu, a meno che tu non scelga di pubblicare una recensione nei commenti.</li>
        <li><strong>Liste di video</strong>: pubbliche e cercabili, con il tuo username, a meno che tu non le renda private dal profilo.</li>
        <li><strong>Minigiochi</strong>: previsioni e punteggi; le classifiche mostrano il tuo username.</li>
        <li><strong>Segnalazioni per il calendario</strong>: quello che scrivi nel modulo.</li>
      </ul>
      <h3>Se ti iscrivi agli aggiornamenti via email</h3>
      <p>Usiamo il tuo indirizzo email per mandarti, ogni tanto, novità sul sito, nuovi video ed eventi. È <strong>facoltativo</strong>: lo attivi tu dal profilo e puoi disattivarlo quando vuoi, dal profilo o dal link in fondo a ogni email.</p>

      <h2>3. Perché li usiamo (basi giuridiche)</h2>
      <ul>
        <li>Per farti usare l'account e le sue funzioni: è il servizio che ci chiedi (art. 6.1.b GDPR).</li>
        <li>Per gli aggiornamenti via email: il tuo consenso, che puoi revocare in ogni momento (art. 6.1.a GDPR).</li>
        <li>Per la sicurezza del sito e per prevenire abusi (dati tecnici, moderazione dei contenuti): il nostro legittimo interesse (art. 6.1.f GDPR).</li>
      </ul>
      <p>Non vendiamo i tuoi dati, non li usiamo per pubblicità e non facciamo profilazione.</p>

      <h2>4. Cookie e memoria del browser</h2>
      <ul>
        <li><strong>Nessun cookie di profilazione</strong> e nessun cookie di terze parti al caricamento delle pagine: per questo non ti chiediamo il consenso con un banner.</li>
        <li>Nella memoria del browser (localStorage) salviamo solo dati <strong>tecnici</strong>: la sessione di accesso al tuo account e alcune preferenze. Servono a far funzionare il sito e non richiedono consenso.</li>
        <li><strong>Font</strong>: i caratteri tipografici sono ospitati sul nostro sito, non su Google Fonts.</li>
        <li><strong>Video di YouTube</strong>: il player si carica <strong>solo quando premi play</strong>, in modalità «privacy avanzata» (youtube-nocookie.com). Da quel momento YouTube (Google) può salvare dati sul tuo dispositivo secondo la sua <a href="https://policies.google.com/privacy?hl=it" target="_blank" rel="noopener">informativa</a>. Le immagini di anteprima dei video sono caricate dai server di YouTube, che ricevono quindi il tuo indirizzo IP.</li>
        <li>I link ai social (Instagram, YouTube, TikTok, X, Threads, Spotify) sono semplici collegamenti: nessun dato passa a quei servizi finché non li apri.</li>
      </ul>

      <h2>5. Chi tratta i dati per nostro conto</h2>
      <p>Usiamo alcuni fornitori, che trattano i dati solo per fornirci il loro servizio:</p>
      <ul>
        <li><strong>Supabase</strong>: database e gestione degli account.</li>
        <li><strong>Vercel</strong>: ospitalità del sito (hosting).</li>
        <li><strong>Resend</strong>: invio delle email di aggiornamento (solo se sei iscritto).</li>
        <li><strong>Google</strong>: accesso con l'account Google, solo se scegli quel metodo.</li>
      </ul>
      <p>Alcuni di questi fornitori hanno sede o server negli Stati Uniti: in quel caso il trasferimento avviene sulla base del Data Privacy Framework UE-USA o delle clausole contrattuali standard approvate dalla Commissione europea.</p>

      <h2>6. Per quanto tempo</h2>
      <ul>
        <li>I dati dell'account e i contenuti che crei restano finché non elimini l'account.</li>
        <li>L'iscrizione agli aggiornamenti resta finché non ti disiscrivi o elimini l'account.</li>
        <li>I dati tecnici dei server sono conservati dai fornitori per il tempo strettamente necessario (di norma pochi giorni o settimane).</li>
      </ul>

      <h2>7. I tuoi diritti</h2>
      <p>Puoi chiedere in ogni momento di accedere ai tuoi dati, correggerli, cancellarli, limitarne l'uso, riceverli in un formato leggibile (portabilità), opporti al loro uso e revocare il consenso dato. Puoi:</p>
      <ul>
        <li><strong>eliminare da solo l'account</strong> e tutti i tuoi dati dalla pagina del <a routerLink="/account">tuo profilo</a> («Elimina account»);</li>
        <li>scrivere a <a [href]="'mailto:' + contatto">{{ contatto }}</a> per tutte le altre richieste.</li>
      </ul>
      <p>Se ritieni che i tuoi dati siano trattati in modo non corretto puoi presentare reclamo al <a href="https://www.garanteprivacy.it" target="_blank" rel="noopener">Garante per la protezione dei dati personali</a>.</p>

      <h2>8. Minori</h2>
      <p>Per creare un account devi avere almeno 14 anni.</p>

      <h2>9. Modifiche</h2>
      <p>Se questa informativa cambia, aggiorneremo la data in cima alla pagina; per le modifiche importanti avviseremo gli iscritti.</p>
    </article>
  `,
  styles: [`
    :host { display: block; padding: 0 16px 48px; }
    .lg { max-width: 720px; margin: 0 auto; font-size: 16px; line-height: 1.6; }
    .lg__kicker { margin: 12px 0 0; font-size: 13px; font-weight: 700; letter-spacing: .06em; text-transform: uppercase; color: var(--subtle); }
    .lg__title { margin: 4px 0 4px; font-family: var(--font-head); font-weight: 800; font-size: clamp(30px, 6vw, 42px); line-height: 1.1; }
    .lg__date { margin: 0 0 20px; color: var(--subtle); font-size: 14px; }
    .lg h2 { margin: 32px 0 8px; font-family: var(--font-head); font-weight: 800; font-size: 22px; line-height: 1.25; }
    .lg h3 { margin: 18px 0 6px; font-size: 16px; }
    .lg p { margin: 0 0 12px; }
    .lg ul { margin: 0 0 12px; padding-left: 22px; }
    .lg li { margin: 0 0 6px; }
    .lg a { color: var(--ink); }
  `]
})
export class PrivacyComponent implements OnInit {
  readonly titolare = TITOLARE;
  readonly contatto = CONTATTO;
  readonly aggiornata = AGGIORNATA;
  ngOnInit() { document.title = 'Privacy e cookie — Fabbricatalogo'; }
}

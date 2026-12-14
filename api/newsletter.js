// Vercel Serverless Function (Node.js)
// POST /api/newsletter   header Authorization: Bearer <token di accesso Supabase di un amministratore>
// body: { subject, body, test }   test=true → la manda solo all'amministratore che la invia
//
// Invia un aggiornamento via email a chi si è iscritto dal proprio profilo (tabella newsletter_subscribers).
// Variabili d'ambiente richieste (Vercel > Settings > Environment Variables):
// - RESEND_API_KEY    chiave API di resend.com (servizio che spedisce le email)
// - NEWSLETTER_FROM   mittente, es. Fabbricatalogo <aggiornamenti@catalogovideodariofabbri.it> (dominio verificato su Resend)
// - SITE_URL          facoltativa, es. https://www.catalogovideodariofabbri.it

const SB_URL = process.env.SUPABASE_URL || 'https://ykqoyozoinehdnltthrz.supabase.co';
const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_tYIEJVVcxF926h-xeTqOLA_NiPOP5xU';
const SITE = (process.env.SITE_URL || 'https://www.catalogovideodariofabbri.it').replace(/\/+$/, '');

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const linkify = s => s.replace(/https?:\/\/[^\s<]+[^\s<.,;:!?)\]]/g, u => `<a href="${u}" style="color:#6e6a8c">${u}</a>`);

function sb(path, token, init = {}) {
  return fetch(SB_URL + path, {
    ...init,
    headers: { apikey: SB_KEY, Authorization: 'Bearer ' + token, 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
}

function render(subject, body, username, unsubUrl) {
  const paras = String(body).trim().split(/\n{2,}/).map(p => `<p style="margin:0 0 16px">${linkify(esc(p)).replace(/\n/g, '<br>')}</p>`).join('');
  const hello = username ? `Ciao @${esc(username)},` : 'Ciao,';
  const html = `<!doctype html><html lang="it"><body style="margin:0;background:#faf6ee;padding:24px 12px;font-family:Arial,Helvetica,sans-serif;color:#1b1714">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e8e1d4;border-radius:16px;padding:28px 24px">
<p style="margin:0 0 6px;font-size:12px;letter-spacing:.08em;text-transform:uppercase;color:#7a7068">Fabbricatalogo</p>
<h1 style="margin:0 0 18px;font-family:Georgia,serif;font-size:24px;line-height:1.2">${esc(subject)}</h1>
<div style="font-size:16px;line-height:1.55"><p style="margin:0 0 16px">${hello}</p>${paras}</div>
<p style="margin:24px 0 0"><a href="${SITE}" style="display:inline-block;background:#1b1714;color:#fff;text-decoration:none;font-weight:bold;padding:10px 18px;border-radius:99px">Apri il catalogo</a></p>
</div>
<p style="max-width:560px;margin:16px auto 0;font-size:12px;line-height:1.5;color:#7a7068;text-align:center">
Ricevi questa email perché ti sei iscritto agli aggiornamenti dal tuo profilo su Fabbricatalogo.<br>
<a href="${unsubUrl}" style="color:#7a7068">Non voglio più ricevere queste email</a> · <a href="${SITE}/privacy" style="color:#7a7068">Privacy</a></p>
</body></html>`;
  const text = `${subject}\n\n${hello}\n\n${String(body).trim()}\n\n${SITE}\n\n—\nRicevi questa email perché ti sei iscritto agli aggiornamenti su Fabbricatalogo.\nPer non riceverle più: ${unsubUrl}\n`;
  return { html, text };
}

export default async function handler(req, res) {
  if (req.method !== 'POST') { res.status(405).json({ message: 'Metodo non consentito' }); return; }
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) { res.status(401).json({ message: 'Accedi con un account amministratore.' }); return; }
  const { subject, body, test } = req.body || {};
  const subj = String(subject || '').trim(), txt = String(body || '').trim();
  if (!subj || subj.length > 150) { res.status(400).json({ message: 'Scrivi un oggetto (massimo 150 caratteri).' }); return; }
  if (!txt || txt.length > 20000) { res.status(400).json({ message: 'Scrivi il testo del messaggio.' }); return; }
  if (!process.env.RESEND_API_KEY || !process.env.NEWSLETTER_FROM) {
    res.status(500).json({ message: 'Invio non configurato: su Vercel mancano RESEND_API_KEY e/o NEWSLETTER_FROM.' }); return;
  }

  // È un amministratore? (is_admin usa il token di chi chiama)
  const adm = await sb('/rest/v1/rpc/is_admin', token, { method: 'POST', body: '{}' });
  if (!adm.ok || (await adm.json()) !== true) { res.status(403).json({ message: 'Solo gli amministratori possono inviare aggiornamenti.' }); return; }

  let recipients;
  if (test) {
    const u = await sb('/auth/v1/user', token);
    const user = u.ok ? await u.json() : null;
    if (!user?.email) { res.status(400).json({ message: 'Il tuo account non ha un indirizzo email.' }); return; }
    recipients = [{ email: user.email, username: null, token: null }];
  } else {
    const r = await sb('/rest/v1/rpc/newsletter_recipients', token, { method: 'POST', body: '{}' });
    if (!r.ok) { res.status(500).json({ message: 'Non riesco a leggere gli iscritti: ' + (await r.text()).slice(0, 200) }); return; }
    recipients = await r.json();
  }
  if (!recipients.length) { res.status(200).json({ sent: 0, failed: 0, message: 'Nessun iscritto.' }); return; }

  const emails = recipients.map(x => {
    const unsub = x.token ? `${SITE}/disiscriviti?t=${x.token}` : `${SITE}/account`;
    const { html, text } = render(subj, txt, x.username, unsub);
    const m = { from: process.env.NEWSLETTER_FROM, to: [x.email], subject: (test ? '[Prova] ' : '') + subj, html, text };
    if (x.token) m.headers = { 'List-Unsubscribe': `<${SITE}/api/unsubscribe?t=${x.token}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' };
    return m;
  });

  let sent = 0, failed = 0, lastError = '';
  for (let i = 0; i < emails.length; i += 100) {
    const chunk = emails.slice(i, i + 100);
    const r = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: { Authorization: 'Bearer ' + process.env.RESEND_API_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify(chunk),
    });
    if (r.ok) sent += chunk.length; else { failed += chunk.length; lastError = (await r.text()).slice(0, 300); }
  }

  if (!test && sent) {
    await sb('/rest/v1/newsletter_log', token, { method: 'POST', headers: { Prefer: 'return=minimal' }, body: JSON.stringify({ subject: subj, body: txt, recipients: sent }) });
  }
  res.status(failed && !sent ? 502 : 200).json({ sent, failed, message: lastError ? 'Errore del servizio email: ' + lastError : '' });
}

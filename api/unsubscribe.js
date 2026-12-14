// Vercel Serverless Function (Node.js)
// /api/unsubscribe?t=<token>
// POST (disiscrizione «con un clic» dei programmi di posta, RFC 8058) → disiscrive subito.
// GET → porta alla pagina /disiscriviti, dove si conferma con un pulsante
//       (così i programmi che aprono i link da soli non disiscrivono nessuno per sbaglio).

const SB_URL = process.env.SUPABASE_URL || 'https://ykqoyozoinehdnltthrz.supabase.co';
const SB_KEY = process.env.SUPABASE_PUBLISHABLE_KEY || 'sb_publishable_tYIEJVVcxF926h-xeTqOLA_NiPOP5xU';

export default async function handler(req, res) {
  const t = String(req.query?.t || '');
  if (!/^[0-9a-f-]{36}$/i.test(t)) { res.status(400).send('Link non valido'); return; }
  if (req.method === 'POST') {
    const r = await fetch(SB_URL + '/rest/v1/rpc/newsletter_unsubscribe', {
      method: 'POST',
      headers: { apikey: SB_KEY, Authorization: 'Bearer ' + SB_KEY, 'Content-Type': 'application/json' },
      body: JSON.stringify({ t }),
    });
    res.status(r.ok ? 200 : 500).send(r.ok ? 'Disiscritto' : 'Errore');
    return;
  }
  res.redirect(302, '/disiscriviti?t=' + encodeURIComponent(t));
}

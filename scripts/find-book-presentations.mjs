// Cerca nel catalogo i video che sono presentazioni di un libro.
//
// Legge le trascrizioni (transcripts/_all.json) e il catalogo (src/assets/videos.json),
// dà a ogni video un punteggio in base a quello che si dice nei primi minuti e alla data
// rispetto all'uscita dei libri di Dario Fabbri, e scrive i candidati in
// src/assets/presentazioni-candidati.json. I candidati vanno poi confermati a mano
// nella pagina Revisione (scheda «Libri»): lo script propone, non decide.
//
// Uso: node scripts/find-book-presentations.mjs

import { readFileSync, writeFileSync } from 'node:fs';

const OUT = 'src/assets/presentazioni-candidati.json';
const INTRO_SEC = 8 * 60;

/* I libri di Dario Fabbri. «uscita» è la data (anche solo anno-mese) da cui partire per
   confrontare le date: quando non è certa è la più prudente tra quelle note. */
export const BOOKS = [
  { title: 'Geopolitica umana', editore: 'Gribaudo', uscita: '2023-09', approx: true, re: /geopolitica umana/ },
  { title: 'Sotto la pelle del mondo', editore: 'Feltrinelli', uscita: '2024-09', approx: true, re: /sotto la pelle del mondo/ },
  { title: 'Il destino dei popoli', editore: 'Gribaudo', uscita: '2025-10-14', re: /(il )?destino dei popoli/ },
  { title: "L'impero e il diluvio", editore: 'Rizzoli', uscita: '2026-11', approx: true, re: /(l')?impero e il diluvio/ },
];

const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[’`]/g, "'").replace(/\s+/g, ' ');
const ytId = url => { const m = /(?:embed\/|youtu\.be\/|[?&]v=)([^?&/]+)/.exec(url || ''); return m ? m[1] : null; };
const monthsBetween = (a, b) => (b - a) / (30.44 * 24 * 3600 * 1000);

/* Segnali. Ogni voce: espressione, punti nei primi minuti, punti nel resto, tetto. */
const SIGNALS = [
  { k: 'presentazione', re: /presenta\w* (del |il |questo |quest'|un )?(suo |mio |tuo |nostro |nuovo |ultimo )?libro|presentiamo (il |questo )?(suo |nuovo |ultimo )?libro/g, intro: 4, rest: 1, max: 10 },
  { k: 'suo libro', re: /\b(suo|tuo|mio|nuovo|ultimo|questo) libro\b/g, intro: 2, rest: .5, max: 7 },
  { k: 'dedicata al libro', re: /dedicat\w+ (al|a questo) (suo |nuovo )?libro/g, intro: 4, rest: 1, max: 6 },
  { k: 'firmacopie', re: /firma ?copie|autograf\w*|copie del libro|acquistare il libro|comprare il libro|in vendita/g, intro: 3, rest: 2, max: 5 },
];
/* Frasi che dicono il contrario: «non sarà una presentazione del libro». */
const NEGATION = /non (sara|e|e') (una |la )?presentazione (del|di un) (mio |suo )?libro|non presento (il|un) libro|non parlero del (mio )?libro/;
/* Il moderatore che elenca i libri nella biografia del relatore («è autore di…»). */
const BIO = /(e|e') (l')?autore (del|di|dei)\b[^.]{0,60}(libr|gribaudo|feltrinelli)|tra i suoi libri|ha scritto (diversi|molti|vari) libri/;

function evidence(segs, re, limit, seen) {
  const out = [];
  for (let i = 0; i < segs.length && out.length < limit; i++) {
    const ctx = norm([segs[i - 1]?.text, segs[i].text, segs[i + 1]?.text].filter(Boolean).join(' '));
    if (!new RegExp(re.source).test(norm(segs[i].text) + ' ' + norm(segs[i + 1]?.text || ''))) continue;
    const t = Math.max(0, Math.floor(segs[Math.max(0, i - 1)].start));
    if ([...seen].some(s => Math.abs(s - t) < 20)) continue;
    seen.add(t);
    out.push({ t, text: [segs[i - 1]?.text, segs[i].text, segs[i + 1]?.text, segs[i + 2]?.text].filter(Boolean).join(' ').replace(/\s+/g, ' ').trim().slice(0, 260) });
  }
  return out;
}

function analyse(tr, video) {
  const segs = tr.segments || [];
  const full = norm(segs.map(s => s.text).join(' '));
  const intro = norm(segs.filter(s => s.start < INTRO_SEC).map(s => s.text).join(' '));
  const title = norm(video?.title || tr.title || '');
  const why = [];
  let score = 0;

  for (const s of SIGNALS) {
    const ni = (intro.match(s.re) || []).length, nf = (full.match(s.re) || []).length - ni;
    const pts = Math.min(s.max, ni * s.intro + Math.max(0, nf) * s.rest);
    if (pts > 0) { score += pts; why.push(`${s.k} (${ni} nei primi minuti, ${Math.max(0, nf)} dopo)`); }
  }
  if (/presentazion\w* (del |di un )?libro|presenta il (suo )?libro|presenta il nuovo libro/.test(title)) { score += 8; why.push('«presentazione del libro» nel titolo'); }

  // libro di Fabbri: titolo vicino alla parola «libro», o nel titolo del video
  let book = null, bookPts = 0;
  for (const b of BOOKS) {
    const near = new RegExp(`libro[^.]{0,80}${b.re.source}|${b.re.source}[^.]{0,40}libro|${b.re.source}[^.]{0,30}(gribaudo|feltrinelli)`, 'g');
    const n = (full.match(near) || []).length, inTitle = b.re.test(title);
    const pts = Math.min(6, n * 3) + (inTitle ? 5 : 0);
    if (pts > bookPts) { bookPts = pts; book = b; }
  }
  if (book) { score += bookPts; why.push(`«${book.title}» citato come libro${book.re.test(title) ? ' e nel titolo' : ''}`); }

  // data rispetto all'uscita del libro
  const d = video?.date ? new Date(video.date) : null;
  if (book && d && !isNaN(d)) {
    const m = monthsBetween(new Date(book.uscita), d);
    if (m < -1) { score -= 6; why.push('video precedente all\'uscita del libro'); }
    else if (m <= 4) { score += 4; why.push(m < 1 ? 'nel mese dell\'uscita del libro' : `nei ${Math.ceil(m)} mesi dopo l'uscita del libro`); }
    else if (m <= 14) { score += 2; why.push('entro un anno dall\'uscita del libro'); }
  }

  const negated = NEGATION.test(full);
  if (negated) { score -= 8; why.push('dice che non è una presentazione del libro'); }
  const bio = BIO.test(intro);
  if (bio && score < 12) { score -= 2; why.push('il libro compare nella presentazione del relatore'); }

  // di chi è il libro?
  let kind = 'fabbri';
  const otherAuthor = /(dedicat\w+ al suo libro|il libro di (?!dario)\w+|(suo|tuo) libro)/.test(intro) && !book;
  if (negated) kind = 'citato';
  else if (otherAuthor) kind = 'altro';
  else if (!book) kind = 'altro';

  const seen = new Set();
  const ev = [
    ...evidence(segs, /presenta\w* (del |il |questo )?(suo |mio |tuo |nuovo |ultimo )?libro|dedicat\w+ (al|a questo) (suo |nuovo )?libro|non (sara|e) (una )?presentazione/, 2, seen),
    ...(book ? evidence(segs, book.re, 1, seen) : []),
    ...evidence(segs, /\b(suo|tuo|mio|nuovo|ultimo|questo) libro\b|firma ?copie/, 2, seen),
  ].sort((a, b) => a.t - b.t).slice(0, 4);

  return { score: Math.round(score * 10) / 10, kind, book: book && kind === 'fabbri' ? book.title : '', why, evidence: ev };
}

function main() {
  const videos = JSON.parse(readFileSync('src/assets/videos.json', 'utf8'));
  const byYt = new Map(videos.map(v => [ytId(v.url), v]).filter(([k]) => k));
  const trs = JSON.parse(readFileSync('transcripts/_all.json', 'utf8'));
  const out = [];
  for (const tr of trs) {
    const v = byYt.get(tr.videoId);
    if (!v) continue;
    const r = analyse(tr, v);
    if (r.score < 5 || !r.evidence.length) continue;
    out.push({
      id: v.id, youtubeId: tr.videoId, title: v.title, date: v.date || '',
      formats: v.tags?.format || [],
      confidence: r.score >= 14 ? 'alta' : r.score >= 9 ? 'media' : 'bassa',
      ...r,
    });
  }
  out.sort((a, b) => b.score - a.score);
  const books = BOOKS.map(({ re, ...b }) => b);
  // la data cambia solo se cambiano i candidati, così il file non risulta modificato a ogni esecuzione
  let generated = new Date().toISOString().slice(0, 10);
  try { const old = JSON.parse(readFileSync(OUT, 'utf8')); if (JSON.stringify(old.candidates) === JSON.stringify(out) && JSON.stringify(old.books) === JSON.stringify(books)) generated = old.generated; } catch {}
  writeFileSync(OUT, JSON.stringify({ generated, books, candidates: out }, null, 1) + '\n');
  const c = k => out.filter(x => x.confidence === k).length;
  console.log(`${out.length} candidati (alta ${c('alta')}, media ${c('media')}, bassa ${c('bassa')}) → ${OUT}`);
}

main();

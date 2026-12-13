import { CatalogVideo } from '../shared/catalog-video';

export const SITE_HOST = 'catalogovideodariofabbri.it';

/** Link al singolo video nel catalogo. */
export function videoLink(v: CatalogVideo): string {
  return `${location.origin}/?video=${encodeURIComponent(v.youtubeId || '')}`;
}

/** Condivide il link (menu di condivisione del telefono) oppure lo copia. Restituisce un messaggio. */
export async function shareLink(v: CatalogVideo): Promise<string> {
  const url = videoLink(v);
  const nav: any = navigator;
  if (nav.share) {
    try { await nav.share({ title: v.title, text: v.title + ' — Dario Fabbri', url }); return ''; }
    catch (e: any) { if (e?.name === 'AbortError') return ''; }
  }
  try { await navigator.clipboard.writeText(url); return 'Link copiato.'; }
  catch { prompt('Copia il link', url); return ''; }
}

export interface StoryInfo { stars: number; liked: boolean; watched: boolean; username: string | null; }

const loadImg = (src: string) => new Promise<HTMLImageElement>((res, rej) => {
  const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = rej; i.src = src;
});

/** Miniatura migliore disponibile (maxres non esiste per tutti i video: YouTube restituisce 120×90). */
async function thumb(id: string): Promise<HTMLImageElement | null> {
  for (const q of ['maxresdefault', 'sddefault', 'hqdefault']) {
    try { const i = await loadImg(`https://i.ytimg.com/vi/${id}/${q}.jpg`); if (i.naturalWidth > 200) return i; } catch { }
  }
  return null;
}

function wrap(ctx: CanvasRenderingContext2D, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean), lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    let last = kept[maxLines - 1];
    while (last && ctx.measureText(last + '…').width > maxW) last = last.slice(0, -1);
    kept[maxLines - 1] = last.trimEnd() + '…';
    return kept;
  }
  return lines;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function star(ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, filled: boolean, color: string) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * .45 : r;
    const x = cx + Math.cos(a) * rad, y = cy + Math.sin(a) * rad;
    i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
  }
  ctx.closePath();
  ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = color; ctx.stroke();
  if (filled) { ctx.fillStyle = color; ctx.fill(); }
}

function heart(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, color: string) {
  ctx.beginPath();
  ctx.moveTo(cx, cy + s * .35);
  ctx.bezierCurveTo(cx - s * 1.1, cy - s * .35, cx - s * .5, cy - s * 1.05, cx, cy - s * .45);
  ctx.bezierCurveTo(cx + s * .5, cy - s * 1.05, cx + s * 1.1, cy - s * .35, cx, cy + s * .35);
  ctx.fillStyle = color; ctx.fill();
}

/** Immagine 1080×1920 per le storie di Instagram, nei colori del sito. */
export async function storyImage(v: CatalogVideo, info: StoryInfo): Promise<Blob> {
  const W = 1080, H = 1920, P = 90;
  const RED = '#e2523e', INK = '#141212', VIOLET = '#6e6a8c', LILAC = '#e7e5ee', CREAM = '#fdfcf9';
  try {
    await Promise.all(['400 40px "Archivo Black"', '700 60px Fraunces', '600 36px Archivo', '500 36px Archivo']
      .map(f => (document as any).fonts?.load(f)));
  } catch { }
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = LILAC; ctx.fillRect(0, H - 300, W, 300);

  // intestazione
  ctx.fillStyle = RED; ctx.textBaseline = 'alphabetic';
  ctx.font = '400 46px "Archivo Black", Archivo, Arial, sans-serif';
  ctx.fillText('CATALOGO VIDEO', P, 190);
  ctx.fillStyle = INK; ctx.fillText('DARIO FABBRI', P, 250);

  // miniatura
  let y = 320;
  const tw = W - P * 2, th = Math.round(tw * 9 / 16);
  const img = v.youtubeId ? await thumb(v.youtubeId) : null;
  ctx.save(); rr(ctx, P, y, tw, th, 28); ctx.clip();
  if (img) {
    const s = Math.max(tw / img.naturalWidth, th / img.naturalHeight), iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    ctx.drawImage(img, P + (tw - iw) / 2, y + (th - ih) / 2, iw, ih);
  } else { ctx.fillStyle = INK; ctx.fillRect(P, y, tw, th); }
  ctx.restore();
  y += th + 110;

  // titolo
  ctx.fillStyle = INK; ctx.font = '700 68px Fraunces, Georgia, serif';
  for (const line of wrap(ctx, v.title, tw, 5)) { ctx.fillText(line, P, y); y += 84; }
  y += 6;
  const meta = [v.channel, v.dateLabel].filter(Boolean).join(' · ');
  if (meta) { ctx.fillStyle = VIOLET; ctx.font = '500 36px Archivo, Arial, sans-serif'; ctx.fillText(meta, P, y); y += 70; }

  // voto e mi piace
  y += 40;
  if (info.stars || info.liked) {
    let x = P + 34;
    for (let s = 1; s <= 5; s++) { star(ctx, x, y, 32, s <= info.stars, info.stars ? RED : LILAC); x += 82; }
    if (info.liked) heart(ctx, x + 20, y + 4, 40, RED);
    y += 90;
  }
  if (info.username) {
    ctx.fillStyle = INK; ctx.font = '600 38px Archivo, Arial, sans-serif';
    const what = info.stars ? 'ha votato' : info.liked ? 'ha messo mi piace a' : info.watched ? 'ha visto' : 'consiglia';
    ctx.fillText(`@${info.username} ${what} questo video`, P, y);
  }

  // piede
  ctx.fillStyle = INK; ctx.font = '600 40px Archivo, Arial, sans-serif';
  ctx.fillText('Guardalo su', P, H - 175);
  ctx.font = '400 48px "Archivo Black", Archivo, Arial, sans-serif';
  ctx.fillText(SITE_HOST, P, H - 110);

  return new Promise((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('Immagine non creata')), 'image/png'));
}

/** Apre il menu di condivisione con l'immagine (da lì si sceglie Instagram → Storia); altrimenti la scarica. */
export async function shareStory(v: CatalogVideo, info: StoryInfo): Promise<string> {
  const blob = await storyImage(v, info);
  const name = (v.title || 'video').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '').slice(0, 60) + '-storia.png';
  const file = new File([blob], name, { type: 'image/png' });
  const nav: any = navigator;
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: v.title }); return ''; }
    catch (e: any) { if (e?.name === 'AbortError') return ''; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return 'Immagine scaricata: aprila da Instagram e pubblicala nella tua storia.';
}

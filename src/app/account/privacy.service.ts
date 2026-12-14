import { Injectable, inject } from '@angular/core';
import { AuthService } from '../auth/auth.service';

const missing = (e: any) => !!e && ['PGRST202', 'PGRST205', '42P01', '42883'].includes(e.code);

/** Iscrizione agli aggiornamenti via email, eliminazione dell'account e invio degli aggiornamenti (amministratori). */
@Injectable({ providedIn: 'root' })
export class PrivacyService {
  private auth = inject(AuthService);

  /** true/false = iscritto o no; null = funzione non ancora attiva (manca privacy-newsletter.sql). */
  async subscribed(): Promise<boolean | null> {
    const uid = this.auth.user()?.id;
    if (!uid) return false;
    const c = await this.auth.client();
    const { data, error } = await c.from('newsletter_subscribers').select('user_id').eq('user_id', uid).maybeSingle();
    if (error) { if (missing(error)) return null; throw new Error(error.message); }
    return !!data;
  }

  async setSubscribed(on: boolean): Promise<string | null> {
    const uid = this.auth.user()?.id;
    if (!uid) return 'Accedi per iscriverti.';
    const c = await this.auth.client();
    const { error } = on
      ? await c.from('newsletter_subscribers').upsert({ user_id: uid }, { onConflict: 'user_id', ignoreDuplicates: true })
      : await c.from('newsletter_subscribers').delete().eq('user_id', uid);
    return error ? (missing(error) ? 'Questa funzione non è ancora attiva sul sito.' : error.message) : null;
  }

  async unsubscribeToken(t: string): Promise<boolean> {
    const c = await this.auth.client();
    const { data, error } = await c.rpc('newsletter_unsubscribe', { t });
    if (error) throw new Error(error.message);
    return data === true;
  }

  /** Cancella l'account e tutti i suoi dati, poi esce. */
  async deleteAccount(): Promise<string | null> {
    const c = await this.auth.client();
    const { error } = await c.rpc('delete_my_account');
    if (error) return missing(error) ? 'Questa funzione non è ancora attiva sul sito.' : error.message;
    await this.auth.signOut().catch(() => {});
    try { for (const k of Object.keys(localStorage)) if (k.startsWith('sb-')) localStorage.removeItem(k); } catch { /* */ }
    return null;
  }

  // ---------- Amministratori ----------
  async subscriberCount(): Promise<number | null> {
    const c = await this.auth.client();
    const { data, error } = await c.rpc('newsletter_count');
    if (error) { if (missing(error)) return null; throw new Error(error.message); }
    return typeof data === 'number' ? data : null;
  }

  async log(): Promise<{ id: number; subject: string; recipients: number; created_at: string }[]> {
    const c = await this.auth.client();
    const { data, error } = await c.from('newsletter_log').select('id,subject,recipients,created_at').order('created_at', { ascending: false }).limit(50);
    if (error) return [];
    return data as any;
  }

  async send(subject: string, body: string, test: boolean): Promise<{ sent: number; failed: number; message: string }> {
    const c = await this.auth.client();
    const { data } = await c.auth.getSession();
    const token = data.session?.access_token;
    if (!token) throw new Error('Accedi con il tuo account da amministratore.');
    const r = await fetch('/api/newsletter', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      body: JSON.stringify({ subject, body, test }),
    });
    let j: any = {};
    try { j = await r.json(); } catch { /* risposta non JSON */ }
    if (!r.ok && !j.sent) throw new Error(j.message || 'Invio non riuscito (' + r.status + ').');
    return { sent: j.sent || 0, failed: j.failed || 0, message: j.message || '' };
  }
}

/* Pripojenie prihlasovania (Supabase Auth). Sem patrí LEN adresa projektu a anon/publishable kľúč, nikdy service_role.
 * Ak necháš prázdne, prihlasovacia stránka si pripojenie vypýta pri prvom spustení (uloží sa v tomto zariadení).
 * Verejná adresa webu (GitHub Pages) pre odkazy v e-mailoch (obnova hesla, potvrdenie registrácie), napr. 'https://meno.github.io/tms/login.html'. */
window.TMS_AUTH_DEFAULT = { url: '', key: '', redirect: '' };

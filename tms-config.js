/* Pripojenie prihlasovania (Supabase Auth). Sem patrí LEN adresa projektu a anon/publishable kľúč, nikdy service_role.
 * Pripojenie uložené v zariadení (Nastaviť pripojenie) má prednosť pred týmto predvoleným.
 * Verejná adresa webu (GitHub Pages) pre odkazy v e-mailoch (obnova hesla, potvrdenie registrácie), napr. 'https://meno.github.io/tms/login.html'. */
window.TMS_AUTH_DEFAULT = {
  url: 'https://txtqfrjjhwczbofiadhe.supabase.co',
  key: 'sb_publishable_sZXPe0HwegqPjllKeYPvMg_KTTikrfC',
  redirect: ''
};

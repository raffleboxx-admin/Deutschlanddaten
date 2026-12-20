// Bestätigungsdatei der Google Search Console (vom Nutzer, 20. Dezember 2026). Pages leitet *.html sonst auf die Adresse ohne
// Endung um (308); Google verlangt die Datei unter genau dieser Adresse mit Status 200. Nicht entfernen.
export const onRequestGet = () => new Response('google-site-verification: google60f409567fa954b2.html', { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=3600' } });

// Fußzeile aller Seiten: Version, die gerade ausgeliefert wird (aus /api/version, nicht aus der Seite selbst; so ist sichtbar, was live ist)
(() => {
  const ziele = document.querySelectorAll('[data-version]'); if (!ziele.length) return;
  const d = (s) => s ? s.split('-').reverse().join('.') : '';
  fetch('/api/version', { cache: 'no-store' }).then((r) => r.ok ? r.json() : null).then((v) => {
    const t = v && v.version ? 'Version ' + v.version + (v.datum ? ' vom ' + d(v.datum) : '') : 'Version nicht abrufbar';
    ziele.forEach((e) => { e.textContent = t; if (v && v.aenderung) e.title = 'Letzte Änderung: ' + v.aenderung; });
  }).catch(() => ziele.forEach((e) => { e.textContent = 'Version nicht abrufbar'; }));
})();

/* Wohnungstour-Engine: liest config.json + frames/frames.json einer Wohnung
   und spielt die Einzelbilder scrollgesteuert auf einem Canvas ab. */
{
  const $ = id => document.getElementById(id);
  const base = document.body.dataset.base ||
    `../wohnungen/${location.hash.slice(1) || 'demo-wohnung'}/`;
  const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const canvas = $('bild');
  const ctx = canvas.getContext('2d');
  const track = $('tour');

  let cfg, meta, groesse, bilder = [], geladen = 0, bytes = 0, gesamtBytes = 1;
  let aktuell = 0, ziel = 0, gezeichnet = -1, raumIdx = -1, bereit = false;

  const mb = n => (n / 1048576).toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' MB';
  const setText = (id, t) => { $(id).textContent = t ?? ''; };

  /* ---------- Bildgröße und Canvas ---------- */
  function waehleGroesse() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const breit = innerWidth > 820 && innerWidth * dpr > 1300;
    const sparen = navigator.connection && navigator.connection.saveData;
    return breit && !sparen && meta.sizes['1920'] ? '1920' : '1080';
  }

  function canvasGroesse() {
    const dpr = Math.min(devicePixelRatio || 1, 3);
    canvas.width = Math.round(canvas.clientWidth * dpr);
    canvas.height = Math.round(canvas.clientHeight * dpr);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    gezeichnet = -1;
  }

  function naechstesBild(i) {
    for (let d = 0; d < bilder.length; d++) {
      if (bilder[i - d]) return bilder[i - d];
      if (bilder[i + d]) return bilder[i + d];
    }
    return null;
  }

  function male(img, alpha) {
    const W = canvas.width, H = canvas.height;
    const s = Math.max(W / img.naturalWidth, H / img.naturalHeight);
    const sw = W / s, sh = H / s;
    ctx.globalAlpha = alpha;
    ctx.drawImage(img, (img.naturalWidth - sw) / 2, (img.naturalHeight - sh) / 2, sw, sh, 0, 0, W, H);
  }

  // Position f (Kommazahl): Bild floor(f) zeichnen, das nächste anteilig überblenden
  function zeichne(f) {
    const i = Math.floor(f), u = f - i;
    const a = naechstesBild(i);
    if (!a) return;
    male(a, 1);
    const b = u > 0.02 && bilder[i + 1];
    if (b && b !== a) male(b, u);
    ctx.globalAlpha = 1;
  }

  /* ---------- Laden mit echtem Fortschritt ---------- */
  function ladeReihenfolge(n) {
    const seen = new Uint8Array(n), out = [];
    for (const schritt of [16, 8, 4, 2, 1])
      for (let i = 0; i < n; i += schritt) if (!seen[i]) { seen[i] = 1; out.push(i); }
    if (!seen[n - 1]) out.push(n - 1);
    return out;
  }

  async function ladeBild(i) {
    const url = `${base}frames/${groesse}/${String(i + 1).padStart(4, '0')}.webp`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(url);
    const blob = await r.blob();
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    await img.decode();
    bilder[i] = img;
    geladen++;
    bytes += blob.size;
    fortschritt();
  }

  function fortschritt() {
    const p = Math.min(1, bytes / gesamtBytes);
    $('ladeBalken').style.width = (p * 100).toFixed(1) + '%';
    $('nachladen').firstElementChild.style.width = (p * 100).toFixed(1) + '%';
    setText('ladeText', `${Math.round(p * 100)} % · ${mb(bytes)} von ${mb(gesamtBytes)} · ${geladen} von ${meta.count} Bildern`);
    // Start, sobald jedes vierte Bild da ist; der Rest lädt im Hintergrund nach
    if (!bereit && geladen >= Math.ceil(meta.count / 4)) starten();
    if (geladen === meta.count) $('nachladen').hidden = true;
    gezeichnet = -1;
  }

  async function ladeAlle() {
    const liste = ladeReihenfolge(meta.count);
    let pos = 0, fehler = 0;
    const arbeiter = async () => {
      while (pos < liste.length) {
        const i = liste[pos++];
        try { await ladeBild(i); } catch (e) { fehler++; }
      }
    };
    await Promise.all(Array.from({ length: 6 }, arbeiter));
    if (fehler) setText('ladeText', `${fehler} Bilder konnten nicht geladen werden.`);
    if (!bereit) starten();
  }

  function starten() {
    bereit = true;
    $('laden').classList.add('weg');
    $('nachladen').hidden = geladen === meta.count;
  }

  /* ---------- Inhalte aus der Konfiguration ---------- */
  function fuelleInhalte() {
    document.title = cfg.titel;
    if (cfg.akzent) document.documentElement.style.setProperty('--akzent', cfg.akzent);
    $('demo').hidden = !cfg.demo;
    setText('ladeTitel', cfg.titel);
    setText('titel', cfg.titel);
    setText('adresse', cfg.adresse);
    setText('preis', cfg.preis);
    setText('preisArt', cfg.preisArt);
    setText('flaeche', `${cfg.flaeche} m²`);
    setText('zimmer', cfg.zimmer);
    setText('etage', cfg.etage);
    setText('quelle', [cfg.demo ? 'Beispielwohnung mit erfundenen Daten.' : '', cfg.videoQuelle].filter(Boolean).join(' '));

    const m = cfg.makler || {};
    setText('maklerName', m.name);
    setText('maklerFirma', m.firma);
    const tel = $('maklerTel'), mail = $('maklerMail'), foto = $('maklerFoto');
    tel.textContent = m.telefon || '';
    tel.href = 'tel:' + (m.telefon || '').replace(/[^+\d]/g, '');
    mail.textContent = m.email || '';
    mail.href = 'mailto:' + (m.email || '');
    $('anfrage').href = `mailto:${m.email || ''}?subject=${encodeURIComponent('Anfrage: ' + cfg.titel)}` +
      `&body=${encodeURIComponent(`Guten Tag,\n\nich interessiere mich für die Wohnung „${cfg.titel}“ (${cfg.adresse}) und bitte um einen Besichtigungstermin.\n\n`)}`;
    if (m.foto) foto.style.backgroundImage = `url("${encodeURI(base + m.foto)}")`;
    else foto.textContent = (m.name || '?').split(/\s+/).map(w => w[0]).join('').slice(0, 2);

    const g = cfg.grundriss;
    $('planBild').src = base + g.datei;
    $('planOverlay').setAttribute('viewBox', g.viewBox.join(' '));
    track.style.height = `${(meta.count / meta.fps) * (cfg.vhProSekunde || 70) + 100}vh`;
  }

  /* ---------- Raum und Minimap ---------- */
  function raumBei(t) {
    const r = cfg.raeume;
    for (let i = 0; i < r.length; i++) if (t < r[i].bis) return i;
    return r.length - 1;
  }

  function punktBei(t, r) {
    const w = r.weg || [];
    if (!w.length) return null;
    if (w.length === 1) return w[0];
    const f = Math.min(1, Math.max(0, (t - r.von) / (r.bis - r.von))) * (w.length - 1);
    const k = Math.min(w.length - 2, Math.floor(f)), u = f - k;
    return [w[k][0] + (w[k + 1][0] - w[k][0]) * u, w[k][1] + (w[k + 1][1] - w[k][1]) * u];
  }

  function aktualisiereRaum(t) {
    const i = raumBei(t), r = cfg.raeume[i];
    if (i !== raumIdx) {
      raumIdx = i;
      setText('raumName', r.name);
      setText('raumQm', `${String(r.qm).replace('.', ',')} m²`);
      const el = $('raum');
      el.classList.remove('an'); void el.offsetWidth; el.classList.add('an');
      const fl = $('planRaum');
      if (r.flaeche) {
        const [x, y, w, h] = r.flaeche;
        fl.setAttribute('x', x); fl.setAttribute('y', y);
        fl.setAttribute('width', w); fl.setAttribute('height', h);
        fl.style.display = '';
      } else fl.style.display = 'none';
    }
    const p = punktBei(t, r);
    if (p) for (const id of ['planPunkt', 'planPunktHalo']) {
      $(id).setAttribute('cx', p[0].toFixed(1));
      $(id).setAttribute('cy', p[1].toFixed(1));
    }
  }

  /* ---------- Scroll → Bild ---------- */
  function scrollZiel() {
    const weg = track.offsetHeight - innerHeight;
    const p = Math.min(1, Math.max(0, (scrollY - track.offsetTop) / weg));
    ziel = p * (meta.count - 1);
    $('hinweis').classList.toggle('weg', p > 0.01);
  }

  function schleife() {
    aktuell += (ziel - aktuell) * (ruhig ? 1 : 0.2);
    if (Math.abs(ziel - aktuell) < 0.01) aktuell = ziel;
    const f = Math.round(aktuell * 50) / 50;
    if (f !== gezeichnet) { zeichne(f); gezeichnet = f; }
    aktualisiereRaum(aktuell / meta.fps);
    requestAnimationFrame(schleife);
  }

  async function init() {
    try {
      [cfg, meta] = await Promise.all([
        fetch(base + 'config.json').then(r => r.json()),
        fetch(base + 'frames/frames.json').then(r => r.json())
      ]);
    } catch (e) {
      setText('ladeText', 'Die Wohnungsdaten konnten nicht geladen werden.');
      return;
    }
    groesse = waehleGroesse();
    gesamtBytes = meta.sizes[groesse].bytes || 1;
    fuelleInhalte();
    canvasGroesse();
    scrollZiel();
    aktuell = ziel;
    addEventListener('scroll', scrollZiel, { passive: true });
    const beob = new ResizeObserver(() => { canvasGroesse(); scrollZiel(); });
    beob.observe(canvas);
    requestAnimationFrame(schleife);
    ladeAlle();
  }

  init();
}

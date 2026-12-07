/* =========================================================================
   LED-WAND KONFIGURATOR
   Anpassbare Eckdaten (Gewichte, Feld-Name fürs CRM etc.) unten in CONFIG.
   ========================================================================= */

// Welcher Konfigurator: 'mobil' (Events / Vermietung) oder 'fest' (Festinstallation)
const TRACK = document.body.dataset.track === 'fest' ? 'fest' : 'mobil';
const IS_FEST = TRACK === 'fest';
// Sprache: Deutsch (Standard) oder Englisch (Seiten unter /mobile/english/ und /fixed/english/ mit <html lang="en">)
const EN = document.documentElement.lang === 'en';
const tr = (de, en) => (EN ? en : de);
const DEC = EN ? '.' : ',';

const CONFIG = {
  // Google Tag Manager Container-ID (z. B. 'GTM-ABC1234'). Leer = kein GTM, Events landen trotzdem in
  // window.dataLayer und gehen bei Einbettung per postMessage an die Webseite (siehe TRACKING).
  gtmId: 'GTM-5G4GJ3PJ',
  // Name des versteckten Feldes im echten Kontaktformular der Website.
  // Bitte an den tatsächlichen Feldnamen anpassen, falls abweichend.
  hiddenFieldName: 'ledwall_konfigurator',
  // Empfänger der Anfragen. Versand läuft über unseren Cloudflare Worker (Brevo, eigenes Mail-Design
  // + Bestätigung an den Kunden). Fällt der aus, geht die Anfrage wie bisher über FormSubmit (formsubmit.co).
  recipientEmail: 'hallo@ledwall-360.de',
  mailEndpoint: 'https://konfigurator-anfrage.shrill-math-bebd.workers.dev',
  // Datenschutzerklärung, verlinkt an der Einwilligungs-Checkbox.
  privacyUrl: 'https://ledwall-360.de/datenschutz',
  // Gewichte pro Panel in kg (vom Kunden angegeben)
  weightPerPanel: {
    '0.5x0.5': { indoor: 6, outdoor: 6 },
    '1x0.5':   { indoor: 11, outdoor: 11 }
  },
  // Strom- + Datenkabel (je ca. 60 cm, von Panel zu Panel), pro Panel in kg
  cableWeightPerPanel: 0.5,
  // Festinstallation: Panels 640 × 480 mm, ca. 35 kg/m² inkl. Wandhalterung
  fest: { cabinet: 0.96, small: { w: 0.64, h: 0.48 }, weightPerM2: 35 }
};

const state = {
  location: 'indoor',   // 'indoor' | 'outdoor'
  mount: IS_FEST ? 'fixed' : 'truss', // 'truss' | 'wall' | 'floor' | 'fixed' (Festinstallation an der Hallenwand)
  cols: IS_FEST ? 15 : 10, // mobil: 10 × 0,5 m = 5 m; fest: 15 × 0,32 m = 4,80 m (5 × 960)
  rows: IS_FEST ? 3 : 6,   // mobil: 6 × 0,5 m = 3 m; fest: 3 × 0,96 m = 2,88 m
  pitch: IS_FEST ? 2.5 : 2.9,
  panelType: 'mix',     // Festinstallation: 960 × 960 mit 640 × 480 am Rand (Indoor und Outdoor)
  bracket: true,        // Festinstallation: Wandhalterung (Gestell) immer inklusive
  gob: false,
  controller: 'cable', // 'cable' (live per HDMI) | 'wireless' (Player mit WLAN)
  ratio169: false,      // Größe nur in 16:9-Schritten (Haken bei „Größe der Wand“)
  showEdges: true,
  showDummy: true,     // Figur ist immer sichtbar (kein Schalter mehr)
  content: 'logo',      // 'logo' | 'pink' | 'promo' | 'custom'
  personDist: 3.5       // Abstand Figur ↔ Wand in m (folgt dem Pitch-Richtwert, bis man ihn verstellt)
};

// Raster für die Größe: mobil in 50-cm-Schritten, fest je nach Panel:
// 960er in 0,96 m, 640×480 in 0,64 × 0,48 m, kombiniert Breite in 0,32 m, Höhe in 0,96 m
function getPanelDims() {
  if (IS_FEST) {
    if (state.panelType === 'p640') return { panelW: 0.64, panelH: 0.48 };
    if (state.panelType === 'mix') return { panelW: 0.32, panelH: 0.96 };
    return { panelW: 0.96, panelH: 0.96 };
  }
  return { panelW: 0.5, panelH: 0.5 };
}

// Festinstallation: Spaltenbreiten der Wand. Kombiniert: möglichst viele 960er,
// der Rest (0,64 oder 1,28 m) mit 640×480 am Rand.
function festColumns() {
  if (state.panelType === 'p640') return Array(state.cols).fill(0.64);
  if (state.panelType !== 'mix') return Array(state.cols).fill(0.96);
  const n = state.cols, small = [0, 2, 1][n % 3], big = (n - 2 * small) / 3;
  const cols = Array(big).fill(0.96);
  if (small === 2) return [0.64, ...cols, 0.64];
  if (small === 1) return [...cols, 0.64];
  return cols;
}

// Aufteilung der Wand: zuerst große Panels (0,5 × 1 m, hochkant), bei einem
// Rest von 50 cm eine Reihe kleiner Panels (0,5 × 0,5 m) oben.
function getLayout() {
  if (IS_FEST) {
    const colWidths = festColumns();
    const colPanelH = colWidths.map((w) => (w === 0.96 ? 0.96 : 0.48));
    const totalWidth = colWidths.reduce((a, b) => a + b, 0);
    const totalHeight = state.rows * getPanelDims().panelH;
    const fine = colPanelH.includes(0.48);
    const rowH = fine ? 0.48 : 0.96, nRows = Math.round(totalHeight / rowH);
    const nBigCols = colWidths.filter((w) => w === 0.96).length;
    const big = nBigCols * Math.round(totalHeight / 0.96);
    const small = (colWidths.length - nBigCols) * Math.round(totalHeight / 0.48);
    return { cols: colWidths.length, colWidths, colPanelH, bigRows: nRows, smallRows: 0, rowHeights: Array(nRows).fill(rowH),
      big, small, total: big + small, weight: totalWidth * totalHeight * CONFIG.fest.weightPerM2, totalWidth, totalHeight };
  }
  const cols = state.cols;
  const bigRows = Math.floor(state.rows / 2), smallRows = state.rows % 2;
  const rowHeights = [...Array(bigRows).fill(1), ...Array(smallRows).fill(0.5)]; // von unten nach oben
  const big = cols * bigRows, small = cols * smallRows;
  const weight = big * CONFIG.weightPerPanel['1x0.5'][state.location] + small * CONFIG.weightPerPanel['0.5x0.5'][state.location]
    + (big + small) * CONFIG.cableWeightPerPanel;
  return { cols, bigRows, smallRows, rowHeights, big, small, total: big + small, weight,
    totalWidth: cols * 0.5, totalHeight: state.rows * 0.5 };
}
function panelMixText(L) {
  if (IS_FEST) {
    const parts = [];
    if (L.big) parts.push(`${L.big}× 960×960mm`);
    if (L.small) parts.push(`${L.small}× 640×480mm`);
    return parts.join(' + ');
  }
  const parts = [];
  if (L.big) parts.push(`${L.big}× ${tr('0,5×1m', '0.5×1m')}`);
  if (L.small) parts.push(`${L.small}× ${tr('0,5×0,5m', '0.5×0.5m')}`);
  return parts.join(' + ');
}

/* ---------------------------- THREE.JS SETUP ---------------------------- */

const canvas = document.getElementById('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
const isTouch = window.matchMedia('(pointer: coarse)').matches;
// Auflösung begrenzen: 1,5-fach sieht scharf aus und spart gegenüber 2-fach fast die
// Hälfte der Rechenarbeit. Ist der Rechner trotzdem zu langsam, wird automatisch
// weiter heruntergeregelt (siehe adaptQuality im Loop).
let pixelRatio = Math.min(window.devicePixelRatio, 1.5);
renderer.setPixelRatio(pixelRatio);
renderer.outputEncoding = THREE.sRGBEncoding;

const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0a0a0b, 14, 34);

const camera = new THREE.PerspectiveCamera(42, 1, 0.25, 400);
camera.position.set(6.5, 4, 9);

// Lighting
const ambientLight = new THREE.AmbientLight(0x8a8a95, 0.55);
scene.add(ambientLight);
const hemiLight = new THREE.HemisphereLight(0xcfe6ff, 0x5a6b45, 0);
scene.add(hemiLight);
const keyLight = new THREE.DirectionalLight(0xffffff, 0.9);
keyLight.position.set(6, 10, 6);
scene.add(keyLight);
const rimLight = new THREE.PointLight(0xe7007f, 3, 30);
rimLight.position.set(-6, 3, -4);
scene.add(rimLight);
const backLight = new THREE.PointLight(0xffffff, 0, 40);
backLight.position.set(2, 4, -7);
scene.add(backLight);
let rimBase = 1.8;
const fillLight = new THREE.PointLight(0xffffff, 1.2, 30);
fillLight.position.set(0, 2, 8);
scene.add(fillLight);

// Floor
const floorGeo = new THREE.PlaneGeometry(400, 400);
const floorMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.85, metalness: 0.1 });
const floor = new THREE.Mesh(floorGeo, floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = 0;
scene.add(floor);


/* ------------------------- UMGEBUNG: INDOOR / OUTDOOR ---------------------- */
// Indoor = dunkle Halle / Showroom, Outdoor = Tageslicht mit Himmel, Platz und Bäumen.

const ENVIRONMENTS = {
  indoor: { wallColor: 0x77716a },
  outdoor: { wallColor: 0x5e5a54 }
};
const envGroup = new THREE.Group();
scene.add(envGroup);

const fogBase = { near: 16, far: 36 };
function applyEnvironment() {
  envGroup.clear();
  envGroup.position.x = 0;
  envAnimators.length = 0;
  if (floorMat.map) { floorMat.map = null; floorMat.needsUpdate = true; }
  const { panelW, panelH } = getPanelDims();
  const wallW = state.cols * panelW, wallH = state.rows * panelH;
  if (IS_FEST) {
    if (state.location === 'outdoor') buildStreet(wallW, wallH);
    else buildGym(wallW, wallH);
  } else if (state.location === 'outdoor') {
    // Moderner Stadtpark an einem sonnigen Tag: Platz aus großen Betonplatten, Rasen,
    // Wege, unterschiedliche Bäume. Highlight: Bodenfontäne.
    scene.background = new THREE.Color(PARK_GREEN);
    // Nebel in Rasenfarbe: der Rasen läuft bis zum Horizont grün aus
    scene.fog = new THREE.Fog(PARK_GREEN, 60, 190);
    Object.assign(fogBase, { near: 60, far: 190 });
    hemiLight.color.set(0xdcecff);
    hemiLight.groundColor.set(0x6d7a52);
    floorMat.color.set(0x4d7a35);   // Rasen (Fläche weit draußen)
    floorMat.roughness = 1;
    rimBase = 0;
    ambientLight.intensity = 0.12;
    hemiLight.intensity = 0.55;
    keyLight.intensity = 0.85;
    fillLight.intensity = 0.25;
    keyLight.position.set(8, 14, 10);
    buildPark(wallW, wallH);
  } else {
    // Moderner, heller Showroom: schlichte helle Wände, grauer Designboden (Spachtelboden)
    scene.background = new THREE.Color(0xe2dfda);
    scene.fog = new THREE.Fog(0xe2dfda, 26, 64);
    Object.assign(fogBase, { near: 26, far: 64 });
    floorMat.color.set(0x9a9c9f);   // schickes Hellgrau
    floorMat.roughness = 0.5;
    rimBase = 0.12;                  // nur ein Hauch Pink, Wände bleiben weiß
    ambientLight.intensity = 0.15;
    hemiLight.color.set(0xfffaf3);
    hemiLight.groundColor.set(0x77736e);
    hemiLight.intensity = 0.5;
    keyLight.intensity = 0.55;
    fillLight.intensity = 0.2;
    keyLight.position.set(6, 12, 8);
    const hallW = Math.max(36, wallW + 16), hallH = Math.max(9, wallH + 6);
    // Spachtelboden als eigene Fläche (der gemeinsame Boden bleibt ohne Textur)
    const screed = new THREE.Mesh(new THREE.PlaneGeometry(hallW, 34),
      new THREE.MeshStandardMaterial({ map: makeScreedTexture(), color: 0xffffff, roughness: 0.55, metalness: 0.02 }));
    screed.material.map.repeat.set(hallW / 6, 34 / 6);
    screed.rotation.x = -Math.PI / 2;
    screed.position.set(0, 0.002, 3);
    envGroup.add(screed);
    const hallMat = new THREE.MeshStandardMaterial({ color: 0xdedad4, roughness: 0.92 });
    [[0, -14, 0, hallW], [-hallW / 2, 3, Math.PI / 2, 34], [hallW / 2, 3, -Math.PI / 2, 34]].forEach(([x, z, ry, w]) => {
      const wall = new THREE.Mesh(new THREE.PlaneGeometry(w, hallH), hallMat);
      wall.position.set(x, hallH / 2, z);
      wall.rotation.y = ry;
      envGroup.add(wall);
    });
    const skirt = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.06, 0.02),
      new THREE.MeshStandardMaterial({ color: 0x2b2b2d, roughness: 0.6 }));
    skirt.position.set(0, 0.03, -13.98);
    envGroup.add(skirt);
    buildShowroomDecor(wallW);
  }
}

/* ------------------------------ STADTPARK (MOBIL OUTDOOR) ----------------- */

// Rasen: Grüntöne mit feinen Halmen, nahtlos kachelbar
const makeGrassTexture = memoTexture(function makeGrassTexture() {
  const t = canvasTexture(512, 512, (ctx, W, H) => {
    ctx.fillStyle = '#4f7d36';
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(5);
    for (let i = 0; i < 60; i++) {
      const x = rnd() * W, y = rnd() * H, r = 30 + rnd() * 90;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, rnd() > 0.5 ? 'rgba(120,160,60,0.18)' : 'rgba(30,70,25,0.18)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      [-W, 0, W].forEach((dx) => [-H, 0, H].forEach((dy) => ctx.fillRect(x - r + dx, y - r + dy, 2 * r, 2 * r)));
    }
    for (let i = 0; i < 14000; i++) {
      const x = rnd() * W, y = rnd() * H, l = 2 + rnd() * 5;
      const c = rnd();
      ctx.strokeStyle = c > 0.66 ? 'rgba(140,180,80,0.5)' : c > 0.33 ? 'rgba(40,85,30,0.5)' : 'rgba(95,135,55,0.5)';
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rnd() - 0.5) * 2, y - l); ctx.stroke();
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

// Großformatige Betonplatten 1,2 × 0,6 m im Halbverband (eine Kachel = 2,4 × 2,4 m)
const makePaverTexture = memoTexture(function makePaverTexture() {
  const t = canvasTexture(512, 512, (ctx, W, H) => {
    const rnd = seeded(9);
    const pw = W / 2, ph = H / 4;
    for (let r = 0; r < 4; r++) {
      for (let c = -1; c < 3; c++) {
        const x = c * pw + (r % 2 ? pw / 2 : 0), y = r * ph;
        const tone = 172 + Math.round(rnd() * 14);
        ctx.fillStyle = `rgb(${tone},${tone - 3},${tone - 8})`;
        ctx.fillRect(x, y, pw, ph);
        for (let k = 0; k < 500; k++) {
          ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.12)' : 'rgba(80,78,72,0.12)';
          ctx.fillRect(x + rnd() * pw, y + rnd() * ph, 1.5, 1.5);
        }
      }
    }
    ctx.strokeStyle = 'rgba(105,102,96,0.7)';
    ctx.lineWidth = 2;
    for (let r = 0; r <= 4; r++) { ctx.beginPath(); ctx.moveTo(0, r * ph); ctx.lineTo(W, r * ph); ctx.stroke(); }
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c <= 2; c++) {
        const x = c * pw + (r % 2 ? pw / 2 : 0);
        ctx.beginPath(); ctx.moveTo(x % W, r * ph); ctx.lineTo(x % W, (r + 1) * ph); ctx.stroke();
      }
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

// Wassergebundener Weg: beiger Splitt
const makeGravelTexture = memoTexture(function makeGravelTexture() {
  const t = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#c9b996';
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(13);
    for (let i = 0; i < 5000; i++) {
      const c = rnd();
      ctx.fillStyle = c > 0.6 ? 'rgba(255,248,230,0.5)' : c > 0.3 ? 'rgba(130,112,80,0.45)' : 'rgba(170,150,115,0.6)';
      ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 2, 1 + rnd() * 2);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});


// Organische Laubmasse: Icosaeder mit verschobenen Ecken
function leafClump(r, rnd, mat) {
  const geo = new THREE.IcosahedronGeometry(r, 3);
  const pos = geo.attributes.position, v = new THREE.Vector3();
  const seen = new Map();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const key = `${v.x.toFixed(3)},${v.y.toFixed(3)},${v.z.toFixed(3)}`;
    if (!seen.has(key)) seen.set(key, 0.86 + rnd() * 0.26);
    v.multiplyScalar(seen.get(key));
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  // weiche Schattierung: Normalen zeigen vom Mittelpunkt weg (Geometrie ist nicht indiziert)
  const nrm = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i).normalize();
    nrm.setXYZ(i, v.x, v.y, v.z);
  }
  return new THREE.Mesh(geo, mat);
}

// Parkbäume: 'laub' (Ahorn/Linde), 'birke' (weißer Stamm), 'kiefer' (Nadelbaum)
function buildParkTree(x, z, h, type, seed) {
  const g = new THREE.Group();
  const rnd = seeded(seed);
  const greens = type === 'birke' ? [0x6f9a3e, 0x628c36, 0x7fa84a] : type === 'kiefer' ? [0x2a4a2c, 0x335535, 0x223f26] : [0x4a7a2e, 0x3f6c27, 0x568a36, 0x365e22];
  // Farben als sRGB gemeint (sonst wirken die Grüntöne blass)
  const mats = greens.map((c) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).convertSRGBToLinear(), roughness: 0.9 }));
  const barkColor = type === 'birke' ? 0xe8e4dc : 0x5a4535;
  const bark = new THREE.MeshStandardMaterial({ color: barkColor, roughness: 0.95 });
  if (type === 'kiefer') {
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.16, h * 0.4, 8), bark);
    trunk.position.y = h * 0.2;
    g.add(trunk);
    const tiers = 5;
    for (let i = 0; i < tiers; i++) {
      const rr = (1 - i / tiers) * h * 0.22 + 0.25, hh = h * 0.28;
      const cone = new THREE.Mesh(new THREE.ConeGeometry(rr, hh, 9, 1), mats[i % mats.length]);
      cone.position.y = h * 0.3 + i * h * 0.13 + hh / 2;
      cone.rotation.y = rnd() * Math.PI;
      g.add(cone);
    }
  } else {
    const trunkH = h * (type === 'birke' ? 0.55 : 0.42);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(type === 'birke' ? 0.06 : 0.1, type === 'birke' ? 0.1 : 0.18, trunkH, 9), bark);
    trunk.position.y = trunkH / 2;
    g.add(trunk);
    if (type === 'birke') {
      const markMat = new THREE.MeshStandardMaterial({ color: 0x2a2826, roughness: 1 });
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.02), markMat);
        const a = rnd() * Math.PI * 2, y = 0.3 + rnd() * (trunkH - 0.4);
        m.position.set(Math.cos(a) * 0.085, y, Math.sin(a) * 0.085);
        m.rotation.y = -a;
        g.add(m);
      }
    }
    // Äste
    for (let b = 0; b < 4; b++) {
      const a = (b / 4) * Math.PI * 2 + rnd();
      const len = h * 0.22;
      const dir = new THREE.Vector3(Math.cos(a) * 0.6, 0.8, Math.sin(a) * 0.6).normalize();
      const br = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.06, len, 6), bark);
      br.position.set(dir.x * len / 2, trunkH * 0.85 + dir.y * len / 2, dir.z * len / 2);
      br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      g.add(br);
    }
    // Krone aus mehreren Laubmassen
    const crownY = trunkH + h * 0.2, crownR = h * (type === 'birke' ? 0.2 : 0.27);
    const clumps = type === 'birke' ? 16 : 22;
    for (let i = 0; i < clumps; i++) {
      const a = rnd() * Math.PI * 2, rr = Math.sqrt(rnd()) * crownR * 0.85;
      const cy = crownY + (rnd() - 0.4) * crownR * (type === 'birke' ? 1.8 : 1.2);
      const c = leafClump(crownR * (0.32 + rnd() * 0.22), rnd, mats[Math.floor(rnd() * mats.length)]);
      c.position.set(Math.cos(a) * rr, cy, Math.sin(a) * rr);
      g.add(c);
    }
  }
  g.position.set(x, 0, z);
  g.rotation.y = rnd() * Math.PI * 2;
  return g;
}

// Moderne Sitzbank: heller Betonblock mit Holzauflage
function buildParkBench(x, z, rotY, len = 2.4) {
  const g = new THREE.Group();
  const concrete = new THREE.MeshStandardMaterial({ color: 0xc4c1bb, roughness: 0.9 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x9a6a3f, roughness: 0.7 });
  const block = softBox(len, 0.4, 0.55, 0.03, concrete);
  block.position.y = 0.2;
  g.add(block);
  for (let i = 0; i < 6; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(len - 0.1, 0.04, 0.075), wood);
    slat.position.set(0, 0.42, -0.22 + i * 0.088);
    g.add(slat);
  }
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

// Abfallbehälter aus Edelstahl
function buildParkBin(x, z) {
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x8e9196, roughness: 0.35, metalness: 0.8 });
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.85, 28), steel);
  body.position.y = 0.425;
  g.add(body);
  const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.05, 28), new THREE.MeshStandardMaterial({ color: 0x2c2e31, roughness: 0.5 }));
  lid.position.y = 0.87;
  g.add(lid);
  g.position.set(x, 0, z);
  return g;
}

// Pflanzkübel aus Cortenstahl mit Ziergräsern und pinken Blüten
function buildCortenPlanter(x, z, w = 1.6, d = 0.8, seed = 1) {
  const g = new THREE.Group();
  const rnd = seeded(seed);
  const corten = new THREE.MeshStandardMaterial({ color: 0x8a4a28, roughness: 0.85, metalness: 0.2 });
  // Kasten aus vier Wänden (3 cm Blech), Erde 3 cm unter der Kante: keine überlappenden Flächen, kein Flackern
  const t = 0.03, hBox = 0.55;
  [[w, d / 2 - t / 2, 0], [w, -(d / 2 - t / 2), 0], [d - 2 * t, w / 2 - t / 2, Math.PI / 2], [d - 2 * t, -(w / 2 - t / 2), Math.PI / 2]].forEach(([len, off, rot]) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(len, hBox, t), corten);
    wall.rotation.y = rot;
    if (rot) wall.position.set(off, hBox / 2, 0); else wall.position.set(0, hBox / 2, off);
    g.add(wall);
  });
  const soil = new THREE.Mesh(new THREE.PlaneGeometry(w - 2 * t, d - 2 * t), new THREE.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = hBox - 0.03;
  g.add(soil);
  const grassMats = [0x7d9a4a, 0x99ab5a, 0x6b8a3c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }));
  const blade = new THREE.ConeGeometry(0.012, 1, 3);
  blade.translate(0, 0.5, 0);
  const tufts = Math.round(w * d * 14);
  for (let i = 0; i < tufts; i++) {
    const tx = (rnd() - 0.5) * (w - 0.15), tz = (rnd() - 0.5) * (d - 0.15);
    for (let k = 0; k < 9; k++) {
      const b = new THREE.Mesh(blade, grassMats[k % 3]);
      b.position.set(tx, hBox - 0.03, tz);
      b.scale.y = 0.35 + rnd() * 0.35;
      b.rotation.set((rnd() - 0.5) * 0.9, rnd() * Math.PI, (rnd() - 0.5) * 0.9);
      g.add(b);
    }
  }
  const pink = new THREE.MeshStandardMaterial({ color: 0xd8137a, roughness: 0.7 });
  for (let i = 0; i < Math.round(w * 6); i++) {
    const f = new THREE.Mesh(new THREE.IcosahedronGeometry(0.035, 0), pink);
    f.position.set((rnd() - 0.5) * (w - 0.2), 0.75 + rnd() * 0.2, (rnd() - 0.5) * (d - 0.2));
    g.add(f);
  }
  g.position.set(x, 0, z);
  return g;
}

// Highlight: Bodenfontäne mit tanzenden Wasserstrahlen auf dunklem Granitfeld
function buildFountain(x, z) {
  const g = new THREE.Group();
  const granite = new THREE.MeshStandardMaterial({ color: 0x3b3d40, roughness: 0.25, metalness: 0.2 });
  const field = new THREE.Mesh(new THREE.CircleGeometry(2.2, 48), granite);
  field.rotation.x = -Math.PI / 2;
  field.position.y = 0.02;
  g.add(field);
  const ring = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.32, 48), new THREE.MeshStandardMaterial({ color: 0x6b6d70, roughness: 0.5 }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.021;
  g.add(ring);
  // Wasser als Tropfen-Partikel: steigen auf, fallen im Bogen zurück
  const nozzles = [[0, 0, 2.4, 0.1]];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    nozzles.push([Math.cos(a) * 1.3, Math.sin(a) * 1.3, 1.6, 0.16]);
  }
  nozzles.forEach(([jx, jz]) => {
    const nozzle = new THREE.Mesh(new THREE.CircleGeometry(0.05, 12), new THREE.MeshStandardMaterial({ color: 0x9a9da2, metalness: 0.9, roughness: 0.2 }));
    nozzle.rotation.x = -Math.PI / 2;
    nozzle.position.set(jx, 0.022, jz);
    g.add(nozzle);
  });
  const per = 170, n = nozzles.length * per;
  const posArr = new Float32Array(n * 3);
  const life = new Float32Array(n), vel = new Float32Array(n * 3);
  const rnd = seeded(31);
  const respawn = (i, age) => {
    const [jx, jz, h, spread] = nozzles[Math.floor(i / per)];
    const v0 = Math.sqrt(2 * 9.81 * h) * (0.9 + rnd() * 0.15);
    vel[i * 3] = (rnd() - 0.5) * spread; vel[i * 3 + 1] = v0; vel[i * 3 + 2] = (rnd() - 0.5) * spread;
    life[i] = age;
    posArr[i * 3] = jx; posArr[i * 3 + 1] = 0.03; posArr[i * 3 + 2] = jz;
  };
  for (let i = 0; i < n; i++) {
    respawn(i, 0);
    // Startzustand über die Flugzeit verteilen, damit die Strahlen sofort stehen
    const tt = rnd() * 1.4;
    posArr[i * 3] += vel[i * 3] * tt; posArr[i * 3 + 2] += vel[i * 3 + 2] * tt;
    posArr[i * 3 + 1] = Math.max(0.03, 0.03 + vel[i * 3 + 1] * tt - 4.905 * tt * tt);
    vel[i * 3 + 1] -= 9.81 * tt;
  }
  // feiner Wasserkern pro Düse, damit die Strahlen geschlossen wirken
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xeaf6ff, transparent: true, opacity: 0.22, depthWrite: false });
  nozzles.forEach(([jx, jz, h]) => {
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, h * 0.9, 8, 1, true), coreMat);
    core.position.set(jx, h * 0.45, jz);
    g.add(core);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
  const drop = canvasTexture(32, 32, (ctx, W) => {
    const gr = ctx.createRadialGradient(W / 2, W / 2, 0, W / 2, W / 2, W / 2);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(225,240,255,0.6)'); gr.addColorStop(1, 'rgba(225,240,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, W);
  });
  const water = new THREE.Points(geo, new THREE.PointsMaterial({ size: 0.075, map: drop, transparent: true, depthWrite: false, color: 0xeaf6ff }));
  water.frustumCulled = false;
  g.add(water);
  envAnimators.push((dt) => {
    for (let i = 0; i < n; i++) {
      vel[i * 3 + 1] -= 9.81 * dt;
      posArr[i * 3] += vel[i * 3] * dt;
      posArr[i * 3 + 1] += vel[i * 3 + 1] * dt;
      posArr[i * 3 + 2] += vel[i * 3 + 2] * dt;
      if (posArr[i * 3 + 1] < 0.03) respawn(i, 0);
    }
    geo.attributes.position.needsUpdate = true;
  });
  g.position.set(x, 0, z);
  return g;
}

const PARK_GREEN = new THREE.Color(0x5b8a3c).convertSRGBToLinear();
function buildParkSkyDome() {
  const geo = new THREE.SphereGeometry(330, 48, 24);
  const top = new THREE.Color(0x2f86d6).convertSRGBToLinear();
  const horizon = new THREE.Color(0xbfe0f6).convertSRGBToLinear();
  const pos = geo.attributes.position, cols = [];
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / 330;
    if (y <= 0) c.copy(PARK_GREEN); else c.copy(horizon).lerp(top, Math.pow(y, 0.6));
    cols.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  const dome = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
  dome.renderOrder = -1;
  return dome;
}

function buildPark(wallW, wallH) {
  const side = wallW / 2;
  // Rasen direkt auf dem gemeinsamen Boden (wird in applyEnvironment wieder entfernt)
  const grassTex = makeGrassTexture();
  grassTex.repeat.set(400 / 4, 400 / 4);
  floorMat.map = grassTex;
  floorMat.color.set(0xffffff);
  floorMat.needsUpdate = true;
  // Platz aus Betonplatten mit dunkler Granit-Einfassung
  const plazaW = wallW + 18, z0 = -3, z1 = 11;
  const paverTex = makePaverTexture();
  paverTex.repeat.set(plazaW / 2.4, (z1 - z0) / 2.4);
  const plaza = new THREE.Mesh(new THREE.PlaneGeometry(plazaW, z1 - z0), new THREE.MeshStandardMaterial({ map: paverTex, roughness: 0.85 }));
  plaza.rotation.x = -Math.PI / 2;
  plaza.position.set(0, 0.012, (z0 + z1) / 2);
  envGroup.add(plaza);
  const edgeMat = new THREE.MeshStandardMaterial({ color: 0x55575b, roughness: 0.6 });
  [[0, z0, plazaW + 0.3, 0.15], [0, z1, plazaW + 0.3, 0.15], [-plazaW / 2, (z0 + z1) / 2, 0.15, z1 - z0], [plazaW / 2, (z0 + z1) / 2, 0.15, z1 - z0]].forEach(([ex, ez, ew, ed]) => {
    const e = new THREE.Mesh(new THREE.BoxGeometry(ew, 0.02, ed), edgeMat);
    e.position.set(ex, 0.016, ez);
    envGroup.add(e);
  });
  // Wege: nach links und rechts in den Park, einer nach vorne
  const gravelTex = makeGravelTexture();
  const path = (px, pz, w, d, ry) => {
    const t = gravelTex.clone();
    t.needsUpdate = true;
    t.repeat.set(w / 2, d / 2);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 1 }));
    m.rotation.x = -Math.PI / 2;
    m.rotation.z = ry;
    m.position.set(px, 0.008, pz);
    envGroup.add(m);
  };
  path(-plazaW / 2 - 20, 4, 40, 2.6, 0);
  path(plazaW / 2 + 20, 4, 40, 2.6, 0);
  path(0, z1 + 20, 3.2, 40, 0);
  // Bäume nur links und rechts der Wand: direkt dahinter bleibt der Blick frei.
  // Abstand zur Wandkante wächst mit der Tiefe, damit die Kronen auch aus schrägen Blickwinkeln nicht hinter die Wand rutschen.
  // [Seite, Abstand zur Wandkante, z, Höhe, Art]
  [[-1, 2.5, -6, 7, 'laub'], [-1, 5.5, -11, 8.5, 'birke'], [-1, 3, -16, 9.5, 'kiefer'], [-1, 9, -8, 7.5, 'laub'], [-1, 12, 2, 7.5, 'laub'], [-1, 13, -13, 9, 'birke'],
   [1, 2.5, -7, 8, 'laub'], [1, 6, -12, 9, 'kiefer'], [1, 3, -17, 9.5, 'laub'], [1, 9.5, -7, 7, 'birke'], [1, 12.5, 3, 7, 'laub'], [1, 14, -12, 8.5, 'laub']]
    .forEach(([s, dx, tz, h, type], i) => {
      const tx = s * (side + 1.5 + dx + Math.max(0, -tz) * 0.35);
      envGroup.add(buildParkTree(tx, tz, h, type, 100 + i));
    });
  // Hecke hinter der Wand
  const hedgeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3a6328).convertSRGBToLinear(), roughness: 0.95 });
  const hedgeRnd = seeded(77);
  for (let hx = -plazaW / 2; hx < plazaW / 2; hx += 1.1) {
    const c = leafClump(0.75, hedgeRnd, hedgeMat);
    c.scale.set(1, 0.85, 0.7);
    c.position.set(hx + 0.55, 0.55, z0 - 1.2);
    envGroup.add(c);
  }
  // Himmelskuppel: oben Blau, zum Horizont heller, unterhalb des Horizonts Rasengrün (kein weißer Streifen)
  envGroup.add(buildParkSkyDome());
  // Möblierung vor der Wandebene (z > 0), Mitte bleibt frei für Figur und Abstandslinie
  envGroup.add(buildParkBench(-side - 3.2, 2.6, Math.PI / 2 + 0.25));
  envGroup.add(buildParkBench(side + 3.0, 6.8, -Math.PI / 2 - 0.25));
  envGroup.add(buildParkBin(side + 1.9, 4.6));
  envGroup.add(buildCortenPlanter(-side - 1.6, -0.6, 1.8, 0.8, 21));
  envGroup.add(buildCortenPlanter(side + 1.6, -0.6, 1.8, 0.8, 22));
  // Highlight
  envGroup.add(buildFountain(-side - 4.8, 6.2));
}

/* ------------------------------ PLATZ-DEKO (OUTDOOR) ----------------------- */

const darkMetalMat = () => new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.5, metalness: 0.6 });


/* --------------------------- SHOWROOM-DEKO (INDOOR) ------------------------ */

// Kleiner Zufallsgenerator mit festem Startwert: Pflanzen sehen bei jedem Neuaufbau gleich aus
function seeded(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Spachtelboden: hellgrau mit weicher Wolkung und feinen Poren
const makeScreedTexture = memoTexture(function makeScreedTexture() {
  const t = canvasTexture(512, 512, (ctx, W, H) => {
    ctx.fillStyle = '#86888c';
    ctx.fillRect(0, 0, W, H);
    const rnd = seeded(7);
    for (let i = 0; i < 70; i++) {
      const x = rnd() * W, y = rnd() * H, r = 40 + rnd() * 120;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const light = rnd() > 0.5;
      g.addColorStop(0, light ? 'rgba(255,255,255,0.035)' : 'rgba(60,62,66,0.04)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      // wiederholend zeichnen, damit die Kachel nahtlos ist
      [-W, 0, W].forEach((dx) => [-H, 0, H].forEach((dy) => { ctx.save(); ctx.translate(dx, dy); ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore(); }));
    }
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = rnd() > 0.5 ? 'rgba(255,255,255,0.08)' : 'rgba(40,40,44,0.1)';
      ctx.fillRect(rnd() * W, rnd() * H, 1, 1);
    }
  });
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
});

// Weich gerundeter Quader (Polster): Rechteck mit Rundung, extrudiert mit Fase
function softBox(w, h, d, r, mat) {
  r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
  const s = new THREE.Shape();
  s.moveTo(-w / 2 + r, -h / 2);
  s.lineTo(w / 2 - r, -h / 2); s.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
  s.lineTo(w / 2, h / 2 - r); s.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
  s.lineTo(-w / 2 + r, h / 2); s.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
  s.lineTo(-w / 2, -h / 2 + r); s.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const bev = Math.min(r * 0.6, d / 2 - 0.001);
  const geo = new THREE.ExtrudeGeometry(s, { depth: d - 2 * bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev * 0.8, bevelSegments: 4, curveSegments: 6 });
  geo.translate(0, 0, -(d - 2 * bev) / 2);
  return new THREE.Mesh(geo, mat);
}

// Zimmerpflanze im hohen, matten Keramiktopf: viele einzelne Blätter an Zweigen
function buildPlant(x, z, h = 1.4, seed = 1) {
  const g = new THREE.Group();
  const rnd = seeded(seed);
  const potH = 0.55, potR = 0.24;
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(potR, potR * 0.86, potH, 32),
    new THREE.MeshStandardMaterial({ color: 0x3a3a3c, roughness: 0.75 }));
  pot.position.y = potH / 2;
  g.add(pot);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(potR - 0.008, 0.012, 8, 32), pot.material);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = potH;
  g.add(rim);
  const soil = new THREE.Mesh(new THREE.CircleGeometry(potR - 0.01, 24), new THREE.MeshStandardMaterial({ color: 0x2b2119, roughness: 1 }));
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = potH - 0.03;
  g.add(soil);
  const bark = new THREE.MeshStandardMaterial({ color: 0x5b4636, roughness: 0.9 });
  const leafMats = [0x2f6b3a, 0x3d7d45, 0x285c32, 0x4a8a4e].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.6, side: THREE.DoubleSide }));
  const leafGeo = new THREE.SphereGeometry(1, 10, 6);
  leafGeo.scale(0.055, 0.012, 0.13);
  leafGeo.translate(0, 0, 0.12);
  const trunkH = h * 0.55;
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.026, trunkH, 8), bark);
  trunk.position.y = potH + trunkH / 2;
  g.add(trunk);
  const top = potH + trunkH;
  const branches = 7;
  for (let b = 0; b < branches; b++) {
    const a = (b / branches) * Math.PI * 2 + rnd() * 0.6;
    const by = top - 0.15 + rnd() * 0.35;
    const len = 0.22 + rnd() * 0.22;
    const tilt = 0.5 + rnd() * 0.5;
    const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt));
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.01, len, 6), bark);
    br.position.set(dir.x * len / 2, by + dir.y * len / 2, dir.z * len / 2);
    br.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
    g.add(br);
    // Blätter entlang des Zweigs
    const leaves = 9;
    for (let k = 0; k < leaves; k++) {
      const t = 0.25 + (k / leaves) * 0.85;
      const leaf = new THREE.Mesh(leafGeo, leafMats[Math.floor(rnd() * leafMats.length)]);
      leaf.position.set(dir.x * len * t, by + dir.y * len * t + 0.02, dir.z * len * t);
      leaf.rotation.set(-0.3 - rnd() * 0.9, a + (rnd() - 0.5) * 2.4, (rnd() - 0.5) * 0.6, 'YXZ');
      const sc = 0.8 + rnd() * 0.5;
      leaf.scale.setScalar(sc);
      g.add(leaf);
    }
  }
  // Krone oben etwas dichter
  for (let k = 0; k < 26; k++) {
    const leaf = new THREE.Mesh(leafGeo, leafMats[Math.floor(rnd() * leafMats.length)]);
    const a = rnd() * Math.PI * 2, r = rnd() * 0.18;
    leaf.position.set(Math.cos(a) * r, top + 0.1 + rnd() * 0.3, Math.sin(a) * r);
    leaf.rotation.set(-0.2 - rnd() * 1.1, rnd() * Math.PI * 2, (rnd() - 0.5) * 0.5, 'YXZ');
    leaf.scale.setScalar(0.8 + rnd() * 0.5);
    g.add(leaf);
  }
  g.position.set(x, 0, z);
  return g;
}

// Lounge: Polstersofa in hellem Bouclé, Sessel, Marmor-Couchtisch, runder Teppich
function buildSofa(x, z, rotY) {
  const g = new THREE.Group();
  const fabric = new THREE.MeshStandardMaterial({ color: 0xcdc6bb, roughness: 0.95 });
  const fabric2 = new THREE.MeshStandardMaterial({ color: 0xc2baae, roughness: 0.95 });
  const accent = new THREE.MeshStandardMaterial({ color: 0xc8166f, roughness: 0.85 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.35, metalness: 0.7 });
  const base = softBox(2.2, 0.26, 0.92, 0.08, fabric);
  base.position.set(0, 0.3, 0);
  g.add(base);
  [-0.52, 0.52].forEach((sx) => {
    const seat = softBox(1.0, 0.14, 0.78, 0.06, fabric2);
    seat.position.set(sx, 0.49, 0.04);
    g.add(seat);
    const back = softBox(1.0, 0.42, 0.2, 0.08, fabric2);
    back.position.set(sx, 0.72, -0.34);
    back.rotation.x = -0.12;
    g.add(back);
  });
  [-1, 1].forEach((sx) => {
    const arm = softBox(0.2, 0.36, 0.92, 0.09, fabric);
    arm.position.set(sx * 1.1, 0.55, 0);
    g.add(arm);
    [-1, 1].forEach((sz) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.17, 10), metal);
      l.position.set(sx * 1.0, 0.085, sz * 0.36);
      g.add(l);
    });
  });
  const pillow = softBox(0.42, 0.4, 0.12, 0.1, accent);
  pillow.position.set(-0.7, 0.72, -0.18);
  pillow.rotation.set(-0.25, 0.25, 0.06);
  g.add(pillow);
  const pillow2 = softBox(0.38, 0.36, 0.11, 0.1, new THREE.MeshStandardMaterial({ color: 0x8f877c, roughness: 0.9 }));
  pillow2.position.set(0.72, 0.7, -0.18);
  pillow2.rotation.set(-0.25, -0.2, -0.05);
  g.add(pillow2);
  // Couchtisch: weißer Marmor, schwarzer Sockel, Deko
  const marble = new THREE.MeshStandardMaterial({ color: 0xe6e3df, roughness: 0.18, metalness: 0.05 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.035, 40), marble);
  top.position.set(0, 0.4, 1.05);
  g.add(top);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.38, 24), metal);
  foot.position.set(0, 0.19, 1.05);
  g.add(foot);
  const books = [[0x2b2b2d, 0.035], [0xc9c3b8, 0.03]];
  let by = 0.418;
  books.forEach(([c, hgt], i) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.28 - i * 0.03, hgt, 0.2 - i * 0.02), new THREE.MeshStandardMaterial({ color: c, roughness: 0.7 }));
    b.position.set(-0.12, by + hgt / 2, 1.0);
    b.rotation.y = 0.2 + i * 0.15;
    g.add(b);
    by += hgt;
  });
  const vase = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [0.06, 0], [0.075, 0.06], [0.05, 0.16], [0.03, 0.2], [0.035, 0.22]].map(([a, b]) => new THREE.Vector2(a, b)), 24),
    new THREE.MeshStandardMaterial({ color: 0x1e1e20, roughness: 0.5 }));
  vase.position.set(0.17, 0.418, 1.12);
  g.add(vase);
  // Sessel schräg gegenüber
  const chair = new THREE.Group();
  const cs = softBox(0.78, 0.36, 0.78, 0.12, fabric);
  cs.position.y = 0.3; chair.add(cs);
  const cb = softBox(0.78, 0.4, 0.18, 0.09, fabric2);
  cb.position.set(0, 0.62, -0.3); cb.rotation.x = -0.15; chair.add(cb);
  chair.position.set(1.15, 0, 1.75);
  chair.rotation.y = -2.2;
  g.add(chair);
  // runder Teppich
  const rug = new THREE.Mesh(new THREE.CircleGeometry(1.75, 64), new THREE.MeshStandardMaterial({ color: 0xa79f94, roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.2, 0.006, 0.85);
  g.add(rug);
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  return g;
}

// Stehtisch mit weißer Stretch-Husse, wie auf Events üblich
function buildBarTable(x, z) {
  const g = new THREE.Group();
  const cover = new THREE.MeshStandardMaterial({ color: 0xe9e8e6, roughness: 0.6 });
  const prof = [[0, 0.01], [0.3, 0.01], [0.3, 0.03], [0.2, 0.12], [0.09, 0.45], [0.07, 0.7], [0.12, 0.95], [0.36, 1.08], [0.38, 1.1], [0, 1.1]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(prof.map(([a, b]) => new THREE.Vector2(a, b)), 40), cover);
  g.add(body);
  const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.37, 0.012, 8, 40), cover);
  topRing.rotation.x = Math.PI / 2;
  topRing.position.y = 1.098;
  g.add(topRing);
  // Windlicht mit Kerze
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 20, 1, true),
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.05, transparent: true, opacity: 0.35 }));
  glass.position.set(0.08, 1.16, 0.04);
  g.add(glass);
  const flame = new THREE.Mesh(new THREE.SphereGeometry(0.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffd28a }));
  flame.position.set(0.08, 1.16, 0.04);
  g.add(flame);
  // schmale Vase mit pinker Blüte
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.03, 0.2, 16), new THREE.MeshStandardMaterial({ color: 0x1f1f21, roughness: 0.4 }));
  vase.position.set(-0.1, 1.2, -0.02);
  g.add(vase);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.18, 6), new THREE.MeshStandardMaterial({ color: 0x3d6b3a }));
  stem.position.set(-0.1, 1.38, -0.02);
  g.add(stem);
  const bloom = new THREE.Mesh(new THREE.IcosahedronGeometry(0.04, 1), new THREE.MeshStandardMaterial({ color: 0xd8137a, roughness: 0.7 }));
  bloom.position.set(-0.1, 1.48, -0.02);
  g.add(bloom);
  g.position.set(x, 0, z);
  return g;
}

// Design-Stehleuchte: schlanker Bogen aus Messing mit Kuppelschirm
function buildFloorSpot(x, z, aimX) {
  const g = new THREE.Group();
  const brass = new THREE.MeshStandardMaterial({ color: 0xb8925a, roughness: 0.3, metalness: 0.85 });
  const black = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.45, metalness: 0.4 });
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.18, 0.04, 32), black);
  base.position.y = 0.02;
  g.add(base);
  const dir = Math.sign(aimX - x) || 1;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.04, 0), new THREE.Vector3(0, 2.3, 0), new THREE.Vector3(dir * 0.9, 1.95, 0));
  const arc = new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.014, 8, false), brass);
  g.add(arc);
  const shade = new THREE.Mesh(new THREE.SphereGeometry(0.17, 28, 14, 0, Math.PI * 2, 0, Math.PI / 2), black);
  shade.material.side = THREE.DoubleSide;
  shade.position.set(dir * 0.9, 1.93, 0);
  g.add(shade);
  const bulb = new THREE.Mesh(new THREE.CircleGeometry(0.15, 24), new THREE.MeshBasicMaterial({ color: 0xfff1d6 }));
  bulb.rotation.x = Math.PI / 2;
  bulb.position.set(dir * 0.9, 1.935, 0);
  g.add(bulb);
  g.position.set(x, 0, z);
  return g;
}

function buildShowroomDecor(wallW) {
  const side = wallW / 2;
  // vor der Wandebene (z > 0), damit bei Wandmontage nichts durch die Fassade ragt
  envGroup.add(buildPlant(-side - 0.9, 0.6, 1.6, 11));
  envGroup.add(buildPlant(side + 0.9, 0.6, 1.4, 23));
  envGroup.add(buildPlant(-side - 4.4, 5.0, 1.2, 37));
  envGroup.add(buildSofa(-side - 2.8, 2.6, Math.PI / 3));
  envGroup.add(buildBarTable(side + 2.2, 2.4));
  envGroup.add(buildBarTable(side + 3.4, 3.6));
  envGroup.add(buildFloorSpot(-side - 1.6, 1.5, -side - 3));
  envGroup.add(buildFloorSpot(side + 1.7, 1.2, side + 3));
}


/* ------------------------ TURNHALLE (FESTINSTALLATION) --------------------- */
// Handballhalle nach den Fotos: blauer Hallenboden mit Spielfeldern, braun-beige Prallwand,
// Tore an beiden Stirnseiten, gegenüber Spielerbänke, Kampfgericht und Tribüne.

const FEST_WALL_BOTTOM = () => (state.location === 'outdoor' ? 5 : 2.4);   // Unterkante: Halle 2,4 m, Hausfassade ca. 5 m
const FEST_BRACKET_DEPTH = 0.09;             // Wandhalterung zwischen Modulen und Hallenwand
const festHallWallZ = () => -0.09 - FEST_BRACKET_DEPTH;

// Gezeichnete Texturen merken: Beim Klick auf +/− wird die Umgebung neu aufgebaut,
// die Texturen (und Bilder) sollen dabei nicht jedes Mal neu entstehen und kurz aufblitzen.
function memoTexture(fn, max = 16) {
  const cache = new Map();
  return (...args) => {
    const key = JSON.stringify(args);
    if (cache.has(key)) {
      const t = cache.get(key);
      cache.delete(key); cache.set(key, t);
      return t;
    }
    const t = fn(...args);
    cache.set(key, t);
    if (cache.size > max) {
      const [oldKey, old] = cache.entries().next().value;
      cache.delete(oldKey);
      old.dispose();
    }
    return t;
  };
}

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = maxAnisotropy;
  return t;
}

// Hallenwand: Holzfaserplatten mit Fugen, Stoßkante unten, dunkles Band oben
const makeGymWallTexture = memoTexture(function makeGymWallTexture(w, h) {
  const ppm = Math.min(48, 2048 / Math.max(w, h));
  return canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (ctx, W, H) => {
    ctx.fillStyle = '#b48d5e';
    ctx.fillRect(0, 0, W, H);
    // leichte Struktur
    for (let i = 0; i < W * H / 900; i++) {
      ctx.fillStyle = `rgba(${Math.random() < 0.5 ? '90,60,30' : '230,200,160'},${0.05 + Math.random() * 0.06})`;
      ctx.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 5, 1 + Math.random() * 3);
    }
    const y = (m) => H - m * ppm;          // Meter über dem Boden → Pixel
    // untere Prallwand etwas heller, bis 1,2 m
    ctx.fillStyle = 'rgba(255,235,205,0.10)';
    ctx.fillRect(0, y(1.2), W, 1.2 * ppm);
    ctx.strokeStyle = 'rgba(70,45,20,0.35)';
    ctx.lineWidth = Math.max(1, ppm * 0.02);
    for (let x = 0; x < w; x += 1.25) { ctx.beginPath(); ctx.moveTo(x * ppm, y(0)); ctx.lineTo(x * ppm, y(h - 1)); ctx.stroke(); }
    [1.2, 3.7].forEach((m) => { if (m < h - 1) { ctx.beginPath(); ctx.moveTo(0, y(m)); ctx.lineTo(W, y(m)); ctx.stroke(); } });
    // Holzleiste unten
    ctx.fillStyle = '#8a6a44';
    ctx.fillRect(0, y(0.12), W, 0.12 * ppm);
    // dunkles Band unter der Decke
    ctx.fillStyle = '#3b2a20';
    ctx.fillRect(0, 0, W, ppm * 1.0);
  });
});

// Hallenboden mit Spielfeldern: Handball 40 × 20 m (weiß), Basketball (gelb), Volleyball (grün).
// Die LED-Wand hängt an der Längsseite auf Höhe der Mittellinie. Koordinaten in Metern:
// x quer zur Halle (0 = Mittellinie), z von der LED-Wand weg (zc = Spielfeldmitte).
const GYM = { courtL: 40, courtW: 20, sideZ: 1.6 };
const makeCourtTexture = memoTexture(function makeCourtTexture(hallW, hallD, wallZ) {
  const ppm = Math.min(40, 2048 / hallW);
  const zc = GYM.sideZ + GYM.courtW / 2, hl = GYM.courtL / 2, hw = GYM.courtW / 2;
  return canvasTexture(Math.round(hallW * ppm), Math.round(hallD * ppm), (ctx, W, H) => {
    const X = (m) => (m + hallW / 2) * ppm, Z = (m) => (m - wallZ) * ppm;
    // Hallenboden hellblau, Spielfeld dunkler
    ctx.fillStyle = '#5c9bd6'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2f6db4'; ctx.fillRect(X(-hl), Z(zc - hw), GYM.courtL * ppm, GYM.courtW * ppm);
    // leichter Glanz in Bahnen (Parkett unter der Beschichtung)
    for (let x = 0; x < W; x += ppm * 0.6) { ctx.fillStyle = `rgba(255,255,255,${0.015 + (Math.floor(x / ppm) % 3) * 0.008})`; ctx.fillRect(x, 0, ppm * 0.3, H); }
    const stroke = (color, dash) => {
      ctx.strokeStyle = color; ctx.lineWidth = 0.05 * ppm; ctx.setLineDash(dash ? dash.map((d) => d * ppm) : []);
    };
    const line = (color, pts, dash) => {
      stroke(color, dash); ctx.beginPath();
      pts.forEach(([x, z], i) => (i ? ctx.lineTo(X(x), Z(z)) : ctx.moveTo(X(x), Z(z)))); ctx.stroke();
    };
    const rect = (color, x0, z0, x1, z1) => line(color, [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [x0, z0]]);
    const clipTo = (x0, z0, x1, z1, fn) => {
      ctx.save(); ctx.beginPath(); ctx.rect(X(x0), Z(z0), (x1 - x0) * ppm, (z1 - z0) * ppm); ctx.clip(); fn(); ctx.restore();
    };
    // Volleyball (grün): 18 × 9 m, Angriffslinien 3 m neben der Mitte
    rect('#36a35c', -9, zc - 4.5, 9, zc + 4.5);
    [-3, 3].forEach((x) => line('#36a35c', [[x, zc - 4.5], [x, zc + 4.5]]));
    // Basketball (gelb): 28 × 15 m, Mittelkreis, Zone, Dreierlinie
    const by = '#f2c21b';
    rect(by, -14, zc - 7.5, 14, zc + 7.5);
    line(by, [[0, zc - 7.5], [0, zc + 7.5]]);
    stroke(by); ctx.beginPath(); ctx.arc(X(0), Z(zc), 1.8 * ppm, 0, Math.PI * 2); ctx.stroke();
    [-1, 1].forEach((s) => {
      const end = s * 14, ft = s * (14 - 5.8);
      rect(by, Math.min(end, ft), zc - 2.45, Math.max(end, ft), zc + 2.45);
      stroke(by); ctx.beginPath(); ctx.arc(X(ft), Z(zc), 1.8 * ppm, 0, Math.PI * 2); ctx.stroke();
      clipTo(-14, zc - 6.6, 14, zc + 6.6, () => {
        stroke(by); ctx.beginPath(); ctx.arc(X(s * (14 - 1.575)), Z(zc), 6.75 * ppm, 0, Math.PI * 2); ctx.stroke();
      });
      line(by, [[end, zc - 6.6], [s * (14 - 2.99), zc - 6.6]]);
      line(by, [[end, zc + 6.6], [s * (14 - 2.99), zc + 6.6]]);
    });
    // Handball (weiß): Spielfeld, Mittellinie, 6-m-Raum, 9-m-Linie, 7-m- und 4-m-Strich, Wechselraum
    const wh = '#f6f6f3';
    rect(wh, -hl, zc - hw, hl, zc + hw);
    line(wh, [[0, zc - hw], [0, zc + hw]]);
    const area = (s, r, dash) => {
      const x0 = s * hl;
      stroke(wh, dash); ctx.beginPath();
      if (s < 0) {
        ctx.arc(X(x0), Z(zc - 1.5), r * ppm, -Math.PI / 2, 0, false);
        ctx.lineTo(X(x0 + r), Z(zc + 1.5));
        ctx.arc(X(x0), Z(zc + 1.5), r * ppm, 0, Math.PI / 2, false);
      } else {
        ctx.arc(X(x0), Z(zc - 1.5), r * ppm, -Math.PI / 2, -Math.PI, true);
        ctx.lineTo(X(x0 - r), Z(zc + 1.5));
        ctx.arc(X(x0), Z(zc + 1.5), r * ppm, Math.PI, Math.PI / 2, true);
      }
      ctx.stroke();
    };
    clipTo(-hl, zc - hw, hl, zc + hw, () => [-1, 1].forEach((s) => { area(s, 6); area(s, 9, [0.15, 0.15]); }));
    [-1, 1].forEach((s) => {
      line(wh, [[s * (hl - 7), zc - 0.5], [s * (hl - 7), zc + 0.5]]);
      line(wh, [[s * (hl - 4), zc - 0.075], [s * (hl - 4), zc + 0.075]]);
      // Wechsellinien auf der Seite der Spielerbänke (gegenüber der LED-Wand)
      line(wh, [[s * 4.5, zc + hw - 0.15], [s * 4.5, zc + hw + 0.15]]);
    });
  });
});

// Banner mit Partner-Logo auf weißem Grund (Textur wird einmal geladen und wiederverwendet)
const logoBannerCache = {};
function logoBannerTexture(src) {
  if (logoBannerCache[src]) return logoBannerCache[src];
  const tex = canvasTexture(640, 320, (ctx, W, H) => {
    ctx.fillStyle = '#f7f6f2'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
  });
  const img = new Image();
  img.onload = () => {
    const ctx = tex.image.getContext('2d'), W = tex.image.width, H = tex.image.height;
    const s = Math.min((W * 0.84) / img.width, (H * 0.7) / img.height);
    const w = img.width * s, h = img.height * s;
    ctx.drawImage(img, (W - w) / 2, (H - h) / 2, w, h);
    tex.needsUpdate = true;
  };
  img.src = src;
  return (logoBannerCache[src] = tex);
}

const makeBannerTexture = memoTexture(function makeBannerTexture(kind) {
  return canvasTexture(640, 320, (ctx, W, H) => {
    const designs = {
      white: ['#f3f1ec', '#1d3f8f', 'SPONSOR', tr('Deine Werbung hier', 'Your ad here')],
      blue: ['#1f3f86', '#ffffff', tr('BAUSTOFFE', 'BUILDING SUPPLY'), tr('Partner des Sports', 'Partner of sport')],
      black: ['#17181b', '#ffffff', tr('AUTOHAUS', 'CAR DEALER'), tr('Mobilitätspartner', 'Mobility partner')]
    };
    const [bg, fg, title, sub] = designs[kind];
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,0.15)'; ctx.lineWidth = 6; ctx.strokeRect(3, 3, W - 6, H - 6);
    ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = '800 76px Inter, Arial, sans-serif';
    ctx.fillText(title, W / 2, H * 0.42);
    ctx.font = '500 36px Inter, Arial, sans-serif';
    ctx.fillText(sub, W / 2, H * 0.7);
  });
});

function buildScoreboard(x, y, z) {
  const g = new THREE.Group();
  const tex = canvasTexture(512, 400, (ctx, W, H) => {
    ctx.fillStyle = '#141416'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#c9c9cc'; ctx.lineWidth = 14; ctx.strokeRect(7, 7, W - 14, H - 14);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff7a12';
    ctx.font = '700 120px "Courier New", monospace';
    ctx.fillText('10:00', W / 2, H * 0.24);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 48px Arial, sans-serif';
    ctx.fillText(tr('Heim', 'Home'), W * 0.28, H * 0.5); ctx.fillText(tr('Gast', 'Guest'), W * 0.72, H * 0.5);
    ctx.fillStyle = '#ff7a12';
    ctx.font = '700 120px "Courier New", monospace';
    ctx.fillText('0', W * 0.25, H * 0.77); ctx.fillText(':', W / 2, H * 0.77); ctx.fillText('0', W * 0.75, H * 0.77);
  });
  const box = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.9, 0.12), [
    darkMetalMat(), darkMetalMat(), darkMetalMat(), darkMetalMat(),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }), darkMetalMat()]);
  g.add(box);
  g.position.set(x, y, z + 0.06);
  return g;
}

function buildHandballGoal(z) {
  const g = new THREE.Group();
  const w = 3, h = 2, d = 1, s = 0.08;
  // rot-weiß gestreifte Pfosten und Latte
  const stripes = canvasTexture(16, 128, (ctx, W, H) => {
    for (let i = 0; i < 8; i++) { ctx.fillStyle = i % 2 ? '#ffffff' : '#d81e2a'; ctx.fillRect(0, (i * H) / 8, W, H / 8); }
  });
  const postMat = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.5 });
  [-w / 2 - s / 2, w / 2 + s / 2].forEach((x) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(s, h + s, s), postMat);
    p.position.set(x, (h + s) / 2, 0);
    g.add(p);
  });
  const barTex = stripes.clone(); barTex.needsUpdate = true;
  barTex.wrapS = barTex.wrapT = THREE.RepeatWrapping;
  barTex.repeat.set(1, 1.6);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(s, w + 2 * s, s), new THREE.MeshStandardMaterial({ map: barTex, roughness: 0.5 }));
  bar.rotation.z = Math.PI / 2;
  bar.position.set(0, h + s / 2, 0);
  g.add(bar);
  // Netzbügel hinten und Netz (halbtransparentes Gitter)
  const tubeMat = darkMetalMat();
  const back = new THREE.Mesh(new THREE.BoxGeometry(w + 2 * s, 0.03, 0.03), tubeMat);
  back.position.set(0, 0.015, -d);
  g.add(back);
  [-w / 2, w / 2].forEach((x) => {
    const side = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, d), tubeMat);
    side.position.set(x, 0.015, -d / 2);
    g.add(side);
  });
  const netTex = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(245,245,245,0.85)'; ctx.lineWidth = 2;
    for (let i = 0; i <= 16; i++) {
      ctx.beginPath(); ctx.moveTo((i * W) / 16, 0); ctx.lineTo((i * W) / 16, H); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, (i * H) / 16); ctx.lineTo(W, (i * H) / 16); ctx.stroke();
    }
  });
  netTex.wrapS = netTex.wrapT = THREE.RepeatWrapping;
  const netMat = (rx, ry) => {
    const t = netTex.clone(); t.needsUpdate = true; t.repeat.set(rx, ry);
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false });
  };
  // Rückwand des Netzes schräg vom Querbalken zum Bodenbügel, dazu Seitennetze
  const slant = Math.hypot(h, d);
  const backNet = new THREE.Mesh(new THREE.PlaneGeometry(w, slant), netMat(w * 2.5, slant * 2.5));
  backNet.position.set(0, h / 2, -d / 2);
  backNet.rotation.x = Math.atan2(d, h);
  g.add(backNet);
  [-w / 2, w / 2].forEach((x) => {
    const shape = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(-d, 0), new THREE.Vector2(0, h)]);
    const geo = new THREE.ShapeGeometry(shape);
    const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 2.5, uv.getY(i) * 2.5);
    const m = new THREE.Mesh(geo, netMat(1, 1));
    m.rotation.y = Math.PI / 2;
    m.position.set(x, 0, 0);
    g.add(m);
  });
  g.position.set(0, 0, z);
  return g;
}

function buildGym(wallW, wallH) {
  const bottom = FEST_WALL_BOTTOM();
  const hallH = Math.max(7.5, bottom + wallH + 1.8);
  const hallW = Math.max(48, GYM.courtL + 8, wallW + 14);
  const wallZ = festHallWallZ();
  const farSide = GYM.sideZ + GYM.courtW;     // Seitenlinie gegenüber der LED-Wand
  const farWall = farSide + 9.5;               // Platz für Bänke, Kampfgericht und Tribüne
  const depth = farWall - wallZ, midZ = (wallZ + farWall) / 2;
  const zc = GYM.sideZ + GYM.courtW / 2;

  scene.background = new THREE.Color(0xd8d3cb);
  scene.fog = new THREE.Fog(0xd8d3cb, 34, 90);
  Object.assign(fogBase, { near: 34, far: 90 });
  floorMat.color.set(0x6f7177);   // außerhalb der Halle neutral
  floorMat.roughness = 0.9;
  rimBase = 0;                    // kein pinker Lichtschein auf dem Hallenboden
  ambientLight.intensity = 0.35;
  hemiLight.color.set(0xffffff);
  hemiLight.groundColor.set(0x5b7fa6);
  hemiLight.intensity = 0.55;
  keyLight.intensity = 0.55;
  fillLight.intensity = 0.25;
  keyLight.position.set(5, 14, 10);

  // Hallenboden mit Spielfeldlinien
  const hallFloor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, depth),
    new THREE.MeshStandardMaterial({ map: makeCourtTexture(hallW, depth, wallZ), roughness: 0.35, metalness: 0.05 }));
  hallFloor.rotation.x = -Math.PI / 2;
  hallFloor.position.set(0, 0.002, midZ);
  envGroup.add(hallFloor);

  // Wände zeigen nur nach innen: Dreht man die Kamera nach draußen, wird die Wand
  // dazwischen unsichtbar (Puppenhaus-Ansicht), so kann man einmal komplett herum.
  const wallMesh = (w, h, map, x, z, ry) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.9 }));
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    envGroup.add(m);
    return m;
  };
  wallMesh(hallW, hallH, makeGymWallTexture(hallW, hallH), 0, wallZ, 0);
  const endTex = makeGymWallTexture(depth, hallH);
  wallMesh(depth, hallH, endTex, -hallW / 2, midZ, Math.PI / 2);
  wallMesh(depth, hallH, endTex, hallW / 2, midZ, -Math.PI / 2);
  wallMesh(hallW, hallH, makeFarWallTexture(hallW, hallH), 0, farWall, Math.PI);
  // Ohne Decke: von oben offen, damit man frei in die Halle schauen kann

  // Tore an beiden Stirnseiten des Spielfelds
  [-1, 1].forEach((s) => {
    const goal = buildHandballGoal(0);
    goal.position.set(s * GYM.courtL / 2, 0, zc);
    goal.rotation.y = -s * Math.PI / 2;
    envGroup.add(goal);
  });

  // Gegenüber: Spielerbänke, Kampfgericht, Ballwagen, Tribüne
  envGroup.add(buildTeamBench(-6.5, farSide + 1.4, 0xc81e2a));
  envGroup.add(buildTeamBench(6.5, farSide + 1.4, 0x1f4fa0));
  envGroup.add(buildTimekeeperTable(0, farSide + 1.3));
  envGroup.add(buildBallCart(-11, farSide + 1.5));
  envGroup.add(buildTribune(farSide + 3.4, farWall, 36));
  // ein paar Bälle auf dem Feld
  [[-14.5, zc + 3.2], [-15.2, zc - 2.1], [13.8, zc + 1.4], [3.5, farSide + 0.9]].forEach(([x, z]) => {
    const b = buildHandball();
    b.position.set(x, 0.095, z);
    envGroup.add(b);
  });

  // Anzeigetafel rechts neben der LED-Wand
  envGroup.add(buildScoreboard(wallW / 2 + 3.0, bottom + Math.min(wallH, 2.4) * 0.4, wallZ));

  // Banner unten an der Prallwand: innen links Bemotion 360, außen rechts New Chapter
  const banner = (kind, w, h, x, y, z = wallZ + 0.01, ry = 0) => {
    const map = kind.endsWith('.png') ? logoBannerTexture(kind) : makeBannerTexture(kind);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.85 }));
    m.position.set(x, y, z);
    m.rotation.y = ry;
    envGroup.add(m);
  };
  const lowY = 1.0, lowH = 1.3;
  [[-1, '/assets/bemotion360-logo.png'], [1, 'black']].forEach(([side, kind]) => banner(kind, 3.0, lowH, side * (Math.max(3.4, wallW / 2) + 0.4), lowY));
  [[-1, 'blue'], [1, '/assets/newchapter-logo.png']].forEach(([side, kind]) => banner(kind, 3.0, lowH, side * (Math.max(3.4, wallW / 2) + 3.8), lowY));
  // Banner an den Stirnwänden hinter den Toren
  [[-1, 'white'], [1, 'blue']].forEach(([s, kind]) => banner(kind, 4, 1.4, s * (hallW / 2 - 0.01), 3.2, zc, s * -Math.PI / 2));
}

// Gegenüberliegende Hallenwand: hell verputzt, oben ein Fensterband
const makeFarWallTexture = memoTexture(function makeFarWallTexture(w, h) {
  const ppm = Math.min(40, 2048 / w);
  return canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (ctx, W, H) => {
    ctx.fillStyle = '#d9d4ca'; ctx.fillRect(0, 0, W, H);
    const y = (m) => H - m * ppm;
    ctx.fillStyle = '#b48d5e'; ctx.fillRect(0, y(2.6), W, 2.6 * ppm);     // Prallwand unten (hinter der Tribüne)
    ctx.fillStyle = '#3b2a20'; ctx.fillRect(0, 0, W, ppm * 0.6);
    // Fensterband
    for (let x = 1; x < w - 2; x += 3.2) {
      const g = ctx.createLinearGradient(0, y(h - 0.8), 0, y(h - 2.4));
      g.addColorStop(0, '#cfe6f7'); g.addColorStop(1, '#9cc6e6');
      ctx.fillStyle = g; ctx.fillRect(x * ppm, y(h - 0.8), 2.8 * ppm, 1.6 * ppm);
      ctx.strokeStyle = '#6d7277'; ctx.lineWidth = Math.max(2, ppm * 0.06);
      ctx.strokeRect(x * ppm, y(h - 0.8), 2.8 * ppm, 1.6 * ppm);
      ctx.beginPath(); ctx.moveTo((x + 1.4) * ppm, y(h - 0.8)); ctx.lineTo((x + 1.4) * ppm, y(h - 2.4)); ctx.stroke();
    }
  });
});

// Spielerbank: Metallgestell mit sieben Schalensitzen in Teamfarbe, Blick zum Spielfeld (−z)
function buildTeamBench(x, z, color) {
  const g = new THREE.Group();
  const metal = darkMetalMat();
  const seatMat = new THREE.MeshStandardMaterial({ color, roughness: 0.45 });
  const n = 7, len = n * 0.55;
  const rail = new THREE.Mesh(new THREE.BoxGeometry(len + 0.1, 0.05, 0.05), metal);
  rail.position.set(0, 0.38, 0.05);
  g.add(rail);
  [-len / 2, 0, len / 2].forEach((px) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.4), metal);
    leg.position.set(px, 0.2, 0.05);
    g.add(leg);
  });
  for (let i = 0; i < n; i++) {
    const sx = -len / 2 + 0.275 + i * 0.55;
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.06, 0.42), seatMat);
    seat.position.set(sx, 0.44, 0);
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.42, 0.05), seatMat);
    back.position.set(sx, 0.68, 0.22);
    back.rotation.x = -0.12;
    g.add(back);
  }
  // Trinkflaschen und Handtuch
  const bottle = new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.3 });
  [-0.8, -0.65, 1.1].forEach((bx) => {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 10), bottle);
    b.position.set(bx, 0.11, -0.4);
    g.add(b);
  });
  g.position.set(x, 0, z);
  return g;
}

// Kampfgericht: Tisch mit Sponsorblende, zwei Stühle, Laptop
function buildTimekeeperTable(x, z) {
  const g = new THREE.Group();
  const front = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.75, 0.7), [
    darkMetalMat(), darkMetalMat(), new THREE.MeshStandardMaterial({ color: 0xf2f0ea }), darkMetalMat(), darkMetalMat(),
    new THREE.MeshStandardMaterial({ map: makeBannerTexture('white'), roughness: 0.8 })]);
  front.position.set(0, 0.375, 0);
  g.add(front);
  const chairMat = new THREE.MeshStandardMaterial({ color: 0x2b2d30, roughness: 0.6 });
  [-0.7, 0.7].forEach((cx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.06, 0.45), chairMat);
    seat.position.set(cx, 0.46, 0.65);
    g.add(seat);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.05), chairMat);
    back.position.set(cx, 0.72, 0.88);
    g.add(back);
  });
  const laptop = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.22, 0.02), new THREE.MeshStandardMaterial({ color: 0x9a9da3, metalness: 0.6, roughness: 0.3 }));
  laptop.position.set(-0.7, 0.86, 0.15);
  laptop.rotation.x = 0.25;
  g.add(laptop);
  g.position.set(x, 0, z);
  return g;
}

// Handball: gelbe Kugel mit blauen und roten Bögen
let handballTex = null;
function buildHandball() {
  handballTex = handballTex || canvasTexture(256, 128, (ctx, W, H) => {
    ctx.fillStyle = '#f4d31d'; ctx.fillRect(0, 0, W, H);
    ctx.lineWidth = 14;
    [['#1f4fa0', 0], ['#d81e2a', W / 2]].forEach(([c, off]) => {
      ctx.strokeStyle = c; ctx.beginPath();
      ctx.moveTo(off, H * 0.2); ctx.bezierCurveTo(off + W * 0.15, H * 0.9, off + W * 0.35, H * 0.1, off + W * 0.5, H * 0.8); ctx.stroke();
    });
  });
  return new THREE.Mesh(new THREE.SphereGeometry(0.095, 20, 14), new THREE.MeshStandardMaterial({ map: handballTex, roughness: 0.55 }));
}

// Ballwagen: Gitterkorb auf Rollen mit Handbällen
function buildBallCart(x, z) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb9bcc2, metalness: 0.7, roughness: 0.35 });
  const w = 0.9, d = 0.6, h = 0.9, y0 = 0.12;
  const bar = (sx, sy, sz, px, py, pz) => { const m = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), metal); m.position.set(px, py, pz); g.add(m); };
  [-w / 2, w / 2].forEach((px) => [-d / 2, d / 2].forEach((pz) => bar(0.02, h, 0.02, px, y0 + h / 2, pz)));
  [y0, y0 + h * 0.5, y0 + h].forEach((py) => {
    [-d / 2, d / 2].forEach((pz) => bar(w, 0.02, 0.02, 0, py, pz));
    [-w / 2, w / 2].forEach((px) => bar(0.02, 0.02, d, px, py, 0));
  });
  for (let i = -3; i <= 3; i++) { bar(0.01, h, 0.01, i * w / 8, y0 + h / 2, d / 2); bar(0.01, h, 0.01, i * w / 8, y0 + h / 2, -d / 2); }
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1c, roughness: 0.8 });
  [-w / 2, w / 2].forEach((px) => [-d / 2, d / 2].forEach((pz) => {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 12), wheelMat);
    wheel.rotation.z = Math.PI / 2; wheel.position.set(px, 0.05, pz); g.add(wheel);
  }));
  for (let i = 0; i < 12; i++) {
    const b = buildHandball();
    b.position.set(-0.3 + (i % 4) * 0.2, y0 + 0.11 + Math.floor(i / 4) * 0.19, -0.12 + ((i * 7) % 3) * 0.12);
    b.rotation.set(i, i * 2, 0);
    g.add(b);
  }
  g.position.set(x, 0, z);
  g.rotation.y = 0.3;
  return g;
}

// Tribüne: fünf Stufen mit blauen Sitzen, vorne ein Geländer mit Sponsorbannern
function buildTribune(z0, z1, length) {
  const g = new THREE.Group();
  const rows = 5, step = (z1 - z0 - 0.4) / rows, rise = 0.42;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9a9893, roughness: 0.95 });
  for (let r = 0; r < rows; r++) {
    const h = rise * (r + 1);
    const blk = new THREE.Mesh(new THREE.BoxGeometry(length, h, step), concrete);
    blk.position.set(0, h / 2, z0 + step * (r + 0.5));
    g.add(blk);
  }
  const back = new THREE.Mesh(new THREE.BoxGeometry(length, rise * rows, z1 - z0 - rows * step), concrete);
  back.position.set(0, rise * rows / 2, z1 - (z1 - z0 - rows * step) / 2);
  g.add(back);
  // Sitze als Instanzen
  const per = Math.floor(length / 0.5), n = per * rows;
  const seatMat = new THREE.MeshStandardMaterial({ color: 0x1f4fa0, roughness: 0.5 });
  const seats = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.07, 0.38), seatMat, n);
  const backs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.42, 0.34, 0.05), seatMat, n);
  let k = 0;
  for (let r = 0; r < rows; r++) for (let i = 0; i < per; i++) {
    const x = -length / 2 + 0.25 + i * 0.5, y = rise * (r + 1), z = z0 + step * r + step * 0.45;
    _m4.makeTranslation(x, y + 0.42, z); seats.setMatrixAt(k, _m4);
    _m4.makeTranslation(x, y + 0.62, z + 0.2); backs.setMatrixAt(k, _m4);
    k++;
  }
  g.add(seats, backs);
  // Geländer vorne mit Bannern
  const metal = darkMetalMat();
  const rail = new THREE.Mesh(new THREE.BoxGeometry(length, 0.05, 0.05), metal);
  rail.position.set(0, 1.0, z0 - 0.05);
  g.add(rail);
  ['white', 'blue', 'black', 'white', 'blue', 'black'].forEach((kind, i) => {
    const w = length / 6 - 0.3;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.8), new THREE.MeshStandardMaterial({ map: makeBannerTexture(kind), roughness: 0.85 }));
    m.position.set(-length / 2 + (i + 0.5) * (length / 6), 0.55, z0 - 0.08);
    m.rotation.y = Math.PI;
    g.add(m);
  });
  return g;
}

/* ------------------------ STRASSE (FESTINSTALLATION OUTDOOR) --------------- */
// Die LED-Wand hängt auf ca. 5 m Höhe an der Stirnseite eines Hauses. Die Straße läuft
// links am Haus vorbei, wer auf das Haus zufährt, schaut direkt auf die Wand.
// Sonniger Tag, Bäume, Gehweg mit Bank und Laternen, geparkte und fahrende Autos.

const envAnimators = [];   // pro Bild aufgerufen (dt), z. B. für fahrende Autos
const carPositions = [];   // fahrende Autos behalten ihre Position, wenn die Umgebung neu aufgebaut wird
const loadImageTexture = memoTexture((src) => {
  const tex = new THREE.TextureLoader().load(src);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
});

// Hausfassade: weißer Putz, unten Schaufenster, Fenster nur neben der LED-Fläche
const makeHouseFacadeTexture = memoTexture(function makeHouseFacadeTexture(w, h, ledX0, ledX1, ledY0, ledY1) {
  const ppm = Math.min(48, 2048 / Math.max(w, h));
  return canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (ctx, W, H) => {
    const X = (m) => (m + w / 2) * ppm, Y = (m) => H - m * ppm;
    ctx.fillStyle = '#eceae4'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < W * H / 500; i++) {
      ctx.fillStyle = `rgba(0,0,0,${Math.random() * 0.03})`; ctx.fillRect(Math.random() * W, Math.random() * H, 2, 2);
    }
    // Sockel und Erdgeschoss mit Schaufenstern
    ctx.fillStyle = '#5c5f63'; ctx.fillRect(0, Y(0.45), W, 0.45 * ppm);
    ctx.fillStyle = '#d9d6cf'; ctx.fillRect(0, Y(3.9), W, 0.25 * ppm);
    for (let x = -w / 2 + 0.8; x < w / 2 - 1.5; x += 3.1) {
      const g = ctx.createLinearGradient(0, Y(3.4), 0, Y(0.6));
      g.addColorStop(0, '#9fb6c4'); g.addColorStop(1, '#556b78');
      ctx.fillStyle = g; ctx.fillRect(X(x), Y(3.4), 2.6 * ppm, 2.8 * ppm);
      ctx.strokeStyle = '#2b2d30'; ctx.lineWidth = 0.08 * ppm; ctx.strokeRect(X(x), Y(3.4), 2.6 * ppm, 2.8 * ppm);
      ctx.fillStyle = 'rgba(255,255,255,0.18)'; ctx.fillRect(X(x + 0.2), Y(3.3), 0.5 * ppm, 2.6 * ppm);
    }
    // Obergeschosse: Fenster dort, wo keine LED-Wand ist
    const rightCols = [w / 2 - 2.4, w / 2 - 4.8].filter((x) => x > ledX1 + 0.8);   // rechts außen max. 2 Spalten
    for (let y = 4.6; y < h - 2; y += 3) {
      for (const x of rightCols) {
        ctx.fillStyle = '#7f98a8'; ctx.fillRect(X(x), Y(y + 1.5), 1.3 * ppm, 1.5 * ppm);
        ctx.strokeStyle = '#f7f6f2'; ctx.lineWidth = 0.1 * ppm; ctx.strokeRect(X(x), Y(y + 1.5), 1.3 * ppm, 1.5 * ppm);
        ctx.fillStyle = '#c9c6bf'; ctx.fillRect(X(x - 0.08), Y(y - 0.02), 1.46 * ppm, 0.1 * ppm);
      }
    }
  });
});

// Einfache Hausfassade mit Fensterraster (Seitenwände, Nachbarhäuser)
const facadeCache = {};
function makeWindowFacade(color, w, h) {
  const key = `${color}|${w}|${h}`;
  if (facadeCache[key]) return facadeCache[key];
  const ppm = Math.min(24, 1024 / Math.max(w, h));
  return (facadeCache[key] = canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (ctx, W, H) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#5c5f63'; ctx.fillRect(0, H - 0.45 * ppm, W, 0.45 * ppm);
    for (let y = 1.2; y < h - 1.5; y += 3) for (let x = 1; x < w - 1.2; x += 2.4) {
      ctx.fillStyle = '#7d93a3'; ctx.fillRect(x * ppm, H - (y + 1.5) * ppm, 1.2 * ppm, 1.5 * ppm);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x * ppm, H - (y + 1.5) * ppm, 1.2 * ppm, 0.08 * ppm);
    }
  }));
}

// Linke Seitenwand des LED-Hauses: Erdgeschoss mit Fenstern, oben nur je ein Fenster
// vorne und hinten, die Mitte bleibt frei für das Plakat
const makePosterSideFacade = memoTexture(function makePosterSideFacade(color, w, h) {
  const ppm = Math.min(24, 1024 / Math.max(w, h));
  return canvasTexture(Math.round(w * ppm), Math.round(h * ppm), (ctx, W, H) => {
    ctx.fillStyle = color; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#5c5f63'; ctx.fillRect(0, H - 0.45 * ppm, W, 0.45 * ppm);
    const win = (x, y) => {
      ctx.fillStyle = '#7d93a3'; ctx.fillRect(x * ppm, H - (y + 1.5) * ppm, 1.2 * ppm, 1.5 * ppm);
      ctx.fillStyle = 'rgba(255,255,255,0.5)'; ctx.fillRect(x * ppm, H - (y + 1.5) * ppm, 1.2 * ppm, 0.08 * ppm);
    };
    for (let x = 1; x < w - 1.2; x += 2.4) win(x, 1.2);
    for (let y = 4.2; y < h - 1.5; y += 3) { win(1, y); win(w - 2.2, y); }
  });
});

// Haus als Block mit Satteldach (Giebel zeigt nach vorne)
function buildHouse(w, h, d, frontMat, sideColor, roofColor = 0x4a4d52, roofMat = null, leftMat = null) {
  const g = new THREE.Group();
  const side = new THREE.MeshStandardMaterial({ map: makeWindowFacade(sideColor, d, h), roughness: 0.9 });
  const plain = new THREE.MeshStandardMaterial({ color: new THREE.Color(sideColor), roughness: 0.9 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [side, leftMat || side, plain, plain, frontMat, plain]);
  body.position.set(0, h / 2, -d / 2);
  g.add(body);
  const rh = Math.min(4, w * 0.35);
  const shape = new THREE.Shape([new THREE.Vector2(-w / 2 - 0.3, 0), new THREE.Vector2(w / 2 + 0.3, 0), new THREE.Vector2(0, rh)]);
  const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: d + 0.4, bevelEnabled: false }),
    roofMat || new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.8 }));
  roof.position.set(0, h, -d - 0.2);
  g.add(roof);
  // Giebelfläche vorne in Fassadenfarbe
  const gable = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape([new THREE.Vector2(-w / 2, 0), new THREE.Vector2(w / 2, 0), new THREE.Vector2(0, rh - 0.3)])),
    new THREE.MeshStandardMaterial({ color: 0xe6e3dc, roughness: 0.9 }));
  gable.position.set(0, h, 0.01);
  g.add(gable);
  return g;
}

// Auto: gerundete Karosserie, schräge Glaskabine, Felgen, Lichter. Fährt entlang +z.
function buildCar(color) {
  const g = new THREE.Group();
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.6 });
  const glass = new THREE.MeshStandardMaterial({ color: 0x1a222b, roughness: 0.08, metalness: 0.7 });
  const trim = new THREE.MeshStandardMaterial({ color: 0x18191b, roughness: 0.6 });
  const body = softBox(4.35, 0.62, 1.82, 0.18, paint);
  body.rotation.y = Math.PI / 2;
  body.position.y = 0.6;
  g.add(body);
  // Kabine: Seitenprofil mit schräger Front- und Heckscheibe, in der Breite extrudiert
  const prof = new THREE.Shape([new THREE.Vector2(-1.45, 0), new THREE.Vector2(1.05, 0), new THREE.Vector2(0.35, 0.58), new THREE.Vector2(-1.1, 0.58)]);
  const cabGeo = new THREE.ExtrudeGeometry(prof, { depth: 1.56, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.04, bevelSegments: 2 });
  const cabin = new THREE.Mesh(cabGeo, glass);
  cabin.rotation.y = -Math.PI / 2;
  cabin.position.set(0.78, 0.9, -0.1);
  g.add(cabin);
  const roof = softBox(1.35, 0.05, 1.5, 0.02, paint);
  roof.rotation.y = Math.PI / 2;
  roof.position.set(0, 1.5, -0.47);
  g.add(roof);
  const tire = new THREE.MeshStandardMaterial({ color: 0x151517, roughness: 0.9 });
  const rim = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.9 });
  [[-0.84, 1.35], [0.84, 1.35], [-0.84, -1.4], [0.84, -1.4]].forEach(([x, z]) => {
    const w = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.24, 24), tire);
    w.rotation.z = Math.PI / 2; w.position.set(x, 0.34, z); g.add(w);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.25, 16), rim);
    r.rotation.z = Math.PI / 2; r.position.set(x, 0.34, z); g.add(r);
  });
  const bumper = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.14, 0.08), trim);
  [2.16, -2.16].forEach((z) => { const b = bumper.clone(); b.position.set(0, 0.36, z); g.add(b); });
  const head = new THREE.MeshBasicMaterial({ color: 0xfff6dc }), tail = new THREE.MeshBasicMaterial({ color: 0xd2141c });
  [-0.62, 0.62].forEach((x) => {
    const h = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.04), head); h.position.set(x, 0.74, 2.17); g.add(h);
    const t = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.08, 0.04), tail); t.position.set(x, 0.76, -2.17); g.add(t);
  });
  return g;
}

// Rote Dachziegel (UV in Metern, 1 Kachel = 2 × 2 m)
let roofTileTex = null;
function makeRoofTileTexture() {
  if (roofTileTex) return roofTileTex;
  roofTileTex = canvasTexture(256, 256, (ctx, W, H) => {
    ctx.fillStyle = '#8e2b1d'; ctx.fillRect(0, 0, W, H);
    const rowH = H / 8, tileW = W / 6;
    for (let r = 0; r < 8; r++) for (let c = -1; c < 7; c++) {
      const x = c * tileW + (r % 2 ? tileW / 2 : 0), y = r * rowH;
      const g = ctx.createLinearGradient(0, y, 0, y + rowH);
      const tint = 150 + Math.floor(Math.random() * 30);
      g.addColorStop(0, `rgb(${tint + 30},${60 + Math.random() * 12},${40})`); g.addColorStop(1, `rgb(${tint - 30},38,26)`);
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(x + 2, y); ctx.lineTo(x + tileW - 2, y); ctx.lineTo(x + tileW - 2, y + rowH - 6);
      ctx.quadraticCurveTo(x + tileW / 2, y + rowH + 2, x + 2, y + rowH - 6); ctx.closePath(); ctx.fill();
    }
  });
  roofTileTex.wrapS = roofTileTex.wrapT = THREE.RepeatWrapping;
  roofTileTex.repeat.set(0.5, 0.5);
  return roofTileTex;
}

// Möwe, sitzend (ca. 0,6 m lang), Blick nach +z
function buildSeagull() {
  const g = new THREE.Group();
  const white = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.8 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x8d949c, roughness: 0.8 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xf2c230, roughness: 0.6 });
  const black = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 });
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), white);
  body.scale.set(1, 0.9, 1.8); body.position.set(0, 0.2, 0); g.add(body);
  [-1, 1].forEach((sx) => {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.15, 12, 8), grey);
    wing.scale.set(0.35, 0.6, 1.9); wing.position.set(sx * 0.12, 0.25, -0.06); g.add(wing);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), new THREE.MeshStandardMaterial({ color: 0xe08a3a }));
    leg.position.set(sx * 0.05, 0.05, 0.02); g.add(leg);
  });
  const tail = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.03, 0.14), black);
  tail.position.set(0, 0.24, -0.3); tail.rotation.x = -0.3; g.add(tail);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), white);
  head.position.set(0, 0.42, 0.2); g.add(head);
  const beak = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.12, 8), yellow);
  beak.rotation.x = Math.PI / 2; beak.position.set(0, 0.41, 0.33); g.add(beak);
  [-1, 1].forEach((sx) => {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.014, 6, 6), black);
    eye.position.set(sx * 0.07, 0.45, 0.25); g.add(eye);
  });
  return g;
}

// Plakat Holstein Kiel (selbst gezeichnet, ohne Vereinswappen)
const makeKielPosterTexture = memoTexture(function makeKielPosterTexture() {
  return canvasTexture(900, 600, (ctx, W, H) => {
    ctx.fillStyle = '#0a3d8f'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H * 0.72, W, H * 0.09);
    ctx.fillStyle = '#d4202a'; ctx.fillRect(0, H * 0.81, W, H * 0.09);
    ctx.fillStyle = '#ffffff'; ctx.textAlign = 'center';
    ctx.font = '700 46px Inter, Arial, sans-serif';
    ctx.fillText('DIE STÖRCHE', W / 2, H * 0.2);
    ctx.font = '800 132px Inter, Arial, sans-serif';
    ctx.fillText('HOLSTEIN', W / 2, H * 0.43);
    ctx.fillText('KIEL', W / 2, H * 0.64);
    ctx.fillStyle = '#0a3d8f'; ctx.font = '700 34px Inter, Arial, sans-serif';
    ctx.fillText(tr('HEIMSPIEL IM HOLSTEIN-STADION', 'HOME GAME AT HOLSTEIN-STADION'), W / 2, H * 0.785);
    ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10; ctx.strokeRect(5, 5, W - 10, H - 10);
  });
});

// Flagge aus dem Fenster gegenüber, leicht gewellt
function buildHangingFlag(src, w, h) {
  const geo = new THREE.PlaneGeometry(w, h, 24, 12);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i);
    pos.setZ(i, Math.sin(x * 3.1) * 0.06 * (0.5 + (h / 2 - y) / h));
  }
  geo.computeVertexNormals();
  const tex = loadImageTexture(src);
  return new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.9, side: THREE.DoubleSide }));
}

// Asphalt mit feiner Körnung, Flickstellen, gestrichelter Mittellinie und Randlinien
const makeAsphaltTexture = memoTexture(function makeAsphaltTexture() {
  const t = canvasTexture(256, 2048, (ctx, W, H) => {
    const rnd = seeded(5);
    ctx.fillStyle = '#45474a'; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 60000; i++) {
      const v = Math.floor(40 + rnd() * 60);
      ctx.fillStyle = `rgba(${v},${v},${v + 2},${0.25 + rnd() * 0.35})`;
      ctx.fillRect(rnd() * W, rnd() * H, 1 + rnd() * 1.5, 1 + rnd() * 1.5);
    }
    for (let i = 0; i < 10; i++) {   // Flickstellen und Reifenspuren
      ctx.fillStyle = `rgba(20,20,22,${0.08 + rnd() * 0.08})`;
      ctx.fillRect(rnd() * W * 0.8, rnd() * H, 20 + rnd() * 70, 40 + rnd() * 160);
    }
    ctx.fillStyle = 'rgba(25,25,27,0.12)';
    [0.3, 0.7].forEach((f) => ctx.fillRect(W * f - 10, 0, 20, H));
    ctx.fillStyle = '#ecebe6';
    for (let y = 0; y < H; y += 256) ctx.fillRect(W / 2 - 3, y, 6, 128);   // Mittellinie gestrichelt
    ctx.fillRect(8, 0, 6, H); ctx.fillRect(W - 14, 0, 6, H);               // Randlinien
  });
  t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1, 4);
  t.anisotropy = 8;
  return t;
});

// Moderne Straßenleuchte: schlanker Mast, flacher LED-Kopf zur Straße (-x)
function buildCityLamp(x, z, h = 6.5) {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.45, metalness: 0.6 });
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, h, 16), metal);
  pole.position.y = h / 2;
  g.add(pole);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.06, 0.08), metal);
  arm.position.set(-0.5, h - 0.05, 0);
  g.add(arm);
  const head = softBox(0.7, 0.08, 0.28, 0.03, metal);
  head.position.set(-1.05, h - 0.06, 0);
  g.add(head);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.2), new THREE.MeshBasicMaterial({ color: 0xfff4dc }));
  led.rotation.x = Math.PI / 2;
  led.position.set(-1.05, h - 0.105, 0);
  g.add(led);
  g.position.set(x, 0, z);
  return g;
}

// Bistrotisch mit zwei Stühlen und pink-weißem Sonnenschirm
function buildCafeTable(x, z, seed) {
  const g = new THREE.Group();
  const rnd = seeded(40 + seed);
  const black = new THREE.MeshStandardMaterial({ color: 0x232427, roughness: 0.5, metalness: 0.5 });
  const marble = new THREE.MeshStandardMaterial({ color: 0xf1efea, roughness: 0.35 });
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.03, 32), marble);
  top.position.y = 0.74; g.add(top);
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 10), black);
  leg.position.y = 0.37; g.add(leg);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.24, 0.03, 24), black);
  foot.position.y = 0.015; g.add(foot);
  // Tassen
  const cup = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  [[-0.14, 0.08], [0.15, -0.06]].forEach(([cx, cz]) => {
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.032, 0.07, 16), cup);
    c.position.set(cx, 0.79, cz); g.add(c);
  });
  // Stühle: Rattan-Optik in Cognac, Gestell schwarz
  const seatMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xa0683a).convertSRGBToLinear(), roughness: 0.8 });
  [-1, 1].forEach((sx) => {
    const ch = new THREE.Group();
    const seat = softBox(0.44, 0.05, 0.42, 0.02, seatMat);
    seat.position.y = 0.46; ch.add(seat);
    const back = softBox(0.44, 0.38, 0.04, 0.02, seatMat);
    back.position.set(0, 0.68, -0.2); back.rotation.x = -0.12; ch.add(back);
    [[-0.19, -0.18], [0.19, -0.18], [-0.19, 0.18], [0.19, 0.18]].forEach(([lx, lz]) => {
      const l = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), black);
      l.position.set(lx, 0.23, lz); ch.add(l);
    });
    ch.position.set(sx * 0.62, 0, (rnd() - 0.5) * 0.15);
    ch.rotation.y = -sx * Math.PI / 2 + (rnd() - 0.5) * 0.4;
    g.add(ch);
  });
  // Sonnenschirm: acht Bahnen abwechselnd pink und weiß
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 2.4, 10), black);
  pole.position.y = 1.2; g.add(pole);
  const pink = new THREE.MeshStandardMaterial({ color: 0xd8137a, roughness: 0.8, side: THREE.DoubleSide });
  const white = new THREE.MeshStandardMaterial({ color: 0xf6f4ef, roughness: 0.8, side: THREE.DoubleSide });
  for (let i = 0; i < 8; i++) {
    const seg = new THREE.Mesh(new THREE.ConeGeometry(1.25, 0.45, 1, 1, true, (i * Math.PI) / 4, Math.PI / 4), i % 2 ? white : pink);
    seg.position.y = 2.3; g.add(seg);
  }
  g.position.set(x, 0, z);
  g.rotation.y = (rnd() - 0.5) * 0.5;
  return g;
}

// Heißluftballon: Hülle mit pinken und dunklen Bahnen, weißer Schriftzug, Korb an Seilen
const makeBalloonTexture = memoTexture(function makeBalloonTexture() {
  return canvasTexture(1024, 512, (ctx, W, H) => {
    for (let i = 0; i < 16; i++) { ctx.fillStyle = i % 2 ? '#e7007f' : '#b0005f'; ctx.fillRect((i * W) / 16, 0, W / 16 + 1, H); }
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H * 0.4, W, H * 0.2);
    ctx.fillStyle = '#e7007f'; ctx.font = '800 64px Inter, Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('LEDWALL 360', W * 0.25, H * 0.5);
    ctx.fillText('LEDWALL 360', W * 0.75, H * 0.5);
  });
});
function buildBalloon() {
  const g = new THREE.Group();
  // Profil: unten schmaler Hals, oben runde Kuppel (Kugel mit R 3,6 m)
  const pts = [], R = 3.6, c = 5.4;
  for (let i = 0; i <= 8; i++) { const y = (i / 8) * 3; pts.push(new THREE.Vector2(0.8 + (2.68 - 0.8) * Math.pow(i / 8, 0.8), y)); }
  for (let i = 1; i <= 24; i++) { const y = 3 + (i / 24) * 6; pts.push(new THREE.Vector2(Math.sqrt(Math.max(0, R * R - (y - c) * (y - c))), y)); }
  const tex = makeBalloonTexture();
  const env = new THREE.Mesh(new THREE.LatheGeometry(pts, 48), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.7, fog: false }));
  env.position.y = 2.2;
  g.add(env);
  const basket = softBox(1.2, 0.9, 1.2, 0.08, new THREE.MeshStandardMaterial({ color: 0x8a5f36, roughness: 0.9, fog: false }));
  basket.position.y = 0.45;
  g.add(basket);
  const rope = new THREE.MeshBasicMaterial({ color: 0x3a3a3a, fog: false });
  [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => {
    const a = new THREE.Vector3(sx * 0.55, 0.9, sz * 0.55), b = new THREE.Vector3(sx * 0.65, 2.25, sz * 0.65);
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, a.distanceTo(b), 4), rope);
    r.position.copy(a).add(b).multiplyScalar(0.5);
    r.lookAt(b); r.rotateX(Math.PI / 2);
    g.add(r);
  });
  const burner = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.3, 12), new THREE.MeshStandardMaterial({ color: 0x6d7076, metalness: 0.7, roughness: 0.4, fog: false }));
  burner.position.y = 1.9;
  g.add(burner);
  return g;
}

function buildStreet(wallW, wallH) {
  const bottom = FEST_WALL_BOTTOM();
  // Haus bleibt gleich groß (wächst nur, wenn die Wand sonst nicht passt); die LED-Wand
  // beginnt links an der Fassade. Dafür wird die ganze Umgebung seitlich verschoben.
  const houseW = Math.max(20, wallW + 3), houseH = Math.max(14, bottom + wallH + 1.5), houseD = 12;
  const front = festHallWallZ();
  const roadX = -(houseW / 2 + 3.5 + 3.5), roadW = 7;
  const ledLeft = -houseW / 2 + 1.5;                       // linke Kante der LED-Wand im Haus
  envGroup.position.x = -wallW / 2 - ledLeft;

  // Himmelskuppel und Nebel in Rasenfarbe wie im Park: kein weißer Streifen am Horizont
  scene.background = new THREE.Color(PARK_GREEN);
  scene.fog = new THREE.Fog(PARK_GREEN, 70, 200);
  Object.assign(fogBase, { near: 70, far: 200 });
  envGroup.add(buildParkSkyDome());
  const grassTex = makeGrassTexture();
  grassTex.repeat.set(400 / 4, 400 / 4);
  floorMat.map = grassTex;
  floorMat.color.set(0xffffff);
  floorMat.needsUpdate = true;
  floorMat.roughness = 1;
  rimBase = 0;
  ambientLight.intensity = 0.15;
  hemiLight.color.set(0xcfe6ff);
  hemiLight.groundColor.set(0x5a6b45);
  hemiLight.intensity = 0.55;
  keyLight.intensity = 0.85;
  fillLight.intensity = 0.3;
  keyLight.position.set(18, 26, 22);

  // Haus mit LED-Wand an der Stirnseite
  const facade = new THREE.MeshStandardMaterial({
    map: makeHouseFacadeTexture(houseW, houseH, ledLeft, ledLeft + wallW, bottom, bottom + wallH), roughness: 0.9 });
  const tiles = new THREE.MeshStandardMaterial({ map: makeRoofTileTexture(), roughness: 0.75 });
  const leftSide = new THREE.MeshStandardMaterial({ map: makePosterSideFacade('#e8e5de', houseD, houseH), roughness: 0.9 });
  const house = buildHouse(houseW, houseH, houseD, facade, '#e8e5de', 0x9a3324, tiles, leftSide);
  house.position.z = front;
  envGroup.add(house);
  // Möwe auf dem Dachfirst, vorne
  const gull = buildSeagull();
  gull.scale.setScalar(1.6);
  gull.position.set(0, houseH + Math.min(4, houseW * 0.35) - 0.05, front - 1.2);
  gull.rotation.y = -0.6;
  envGroup.add(gull);
  // Plakat Holstein Kiel an der linken Hauswand (zur Straße)
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(4.5, 3), new THREE.MeshStandardMaterial({ map: makeKielPosterTexture(), roughness: 0.8 }));
  poster.rotation.y = -Math.PI / 2;
  poster.position.set(-houseW / 2 - 0.03, 4.7, front - houseD / 2);   // tiefer als die LED-Wand (Unterkante 5 m)
  envGroup.add(poster);

  // Flächen: Straße, Gehwege, Vorplatz
  const flat = (w, d, x, z, color, y = 0.01) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ color, roughness: 0.95 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); envGroup.add(m); return m;
  };
  // Plattenbelag (eigene Kopie der Textur, damit jede Fläche ihr eigenes Raster bekommt)
  const paved = (w, d, x, z, y, scale = 1) => {
    const t = makePaverTexture().clone();
    t.needsUpdate = true;
    t.repeat.set(w / (2.4 * scale), d / (2.4 * scale));
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: t, roughness: 0.85 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, y, z); envGroup.add(m); return m;
  };
  const roadTex = makeAsphaltTexture();
  const road = new THREE.Mesh(new THREE.PlaneGeometry(roadW, 200), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.9 }));
  road.rotation.x = -Math.PI / 2; road.position.set(roadX, 0.012, -20); envGroup.add(road);
  paved(3.5, 200, roadX + roadW / 2 + 1.75, -20, 0.03, 0.5);       // Gehweg Hausseite
  flat(2.4, 200, roadX - roadW / 2 - 1.2, -20, 0x4a4c50, 0.02);     // Parkstreifen gegenüber
  paved(4.5, 200, roadX - roadW / 2 - 2.4 - 2.25, -20, 0.03, 0.5);  // Gehweg gegenüber
  paved(houseW, 6, 0, front + 3, 0.02);                              // Vorplatz
  [roadX + roadW / 2 + 0.1, roadX - roadW / 2 - 2.5].forEach((x) => {   // Bordsteine
    const curb = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 200), new THREE.MeshStandardMaterial({ color: 0x9a978f }));
    curb.position.set(x, 0.06, -20); envGroup.add(curb);
  });

  // Zaun mit Hecke vor dem Haus (lässt die Mitte frei)
  const fenceMat = darkMetalMat(), hedgeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3a6328).convertSRGBToLinear(), roughness: 0.95 });
  const hedgeRnd = seeded(91);
  [-1, 1].forEach((s) => {
    const len = houseW / 2 - 2.2, cx = s * (2.2 + len / 2);
    for (let hx = cx - len / 2 + 0.4; hx < cx + len / 2 - 0.3; hx += 0.8) {
      const c = leafClump(0.5, hedgeRnd, hedgeMat);
      c.scale.set(1, 0.95, 0.75);
      c.position.set(hx, 0.48, front + 5.4);
      envGroup.add(c);
    }
    const rail = new THREE.Mesh(new THREE.BoxGeometry(len, 0.05, 0.05), fenceMat);
    rail.position.set(cx, 1.1, front + 5.9); envGroup.add(rail);
    for (let x = cx - len / 2; x <= cx + len / 2 + 0.01; x += 0.25) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.1, 0.03), fenceMat);
      bar.position.set(x, 0.55, front + 5.9); envGroup.add(bar);
    }
  });

  // Gehweg: Bank, Mülleimer, Laternen, Bäume
  const walkX = roadX + roadW / 2 + 2.0;
  envGroup.add(buildParkBench(walkX + 0.9, front + 8, -Math.PI / 2, 2));
  envGroup.add(buildParkBin(walkX + 0.9, front + 10));
  [-30, -10, 12, 32, 52].forEach((z) => envGroup.add(buildCityLamp(roadX + roadW / 2 + 0.5, z)));
  [[walkX + 0.8, 40, 7, 'laub'], [walkX + 0.8, 54, 6.5, 'birke'], [walkX + 0.8, -18, 7, 'laub'], [roadX - roadW / 2 - 5, 4, 7.5, 'laub'], [roadX - roadW / 2 - 5, 22, 6.5, 'birke'],
   [roadX - roadW / 2 - 5, -14, 7, 'laub'], [houseW / 2 + 3, front + 1, 7.5, 'laub'], [houseW / 2 + 5.5, front + 9, 6, 'birke'], [houseW / 2 + 9, front - 4, 9, 'kiefer']]
    .forEach(([x, z, h, type], i) => envGroup.add(buildParkTree(x, z, h, type, 300 + i)));
  envGroup.add(buildCortenPlanter(-houseW / 2 + 1.4, front + 4.4, 1.6, 0.7, 31));
  envGroup.add(buildCortenPlanter(houseW / 2 - 1.4, front + 4.4, 1.6, 0.7, 32));
  // Highlight 1: kleine Café-Terrasse rechts neben der LED-Wand (nur wenn Platz ist)
  const cafeX0 = ledLeft + wallW + 2.2, cafeX1 = houseW / 2 - 3;
  const cafeCount = Math.min(3, Math.floor((cafeX1 - cafeX0) / 2.8));
  for (let i = 0; i < cafeCount; i++) envGroup.add(buildCafeTable(cafeX0 + 1.3 + i * 2.8, front + 2.3, i));
  // Highlight 2: Heißluftballon in LEDWALL-Pink, schwebt langsam über der Stadt
  const balloon = buildBalloon();
  balloon.position.set(houseW / 2 + 25, 30, front - 70);
  envGroup.add(balloon);
  const bx = balloon.position.x;
  let bt = 0;
  envAnimators.push((dt) => {
    bt += dt;
    balloon.position.y = 30 + Math.sin(bt * 0.35) * 1.2;
    balloon.position.x = bx + Math.sin(bt * 0.05) * 8;
    balloon.rotation.y = bt * 0.06;
  });

  // Nachbarhäuser: weiter hinten auf dieser Seite und gegenüber
  const neighbour = (x, z, w, h, d, color, rot) => {
    const plainFront = new THREE.MeshStandardMaterial({ map: makeWindowFacade(color, w, h), roughness: 0.9 });
    const hs = buildHouse(w, h, d, plainFront, color, 0x6b4a3a);
    hs.position.set(x, 0, z); hs.rotation.y = rot; envGroup.add(hs);
  };
  neighbour(0, front - houseD - 6, houseW, 10, 10, '#e2d6c2', 0);
  neighbour(1, front - houseD - 22, houseW + 2, 12, 12, '#d8dde2', 0);
  const oppX = roadX - roadW / 2 - 7.5;
  [[-30, 12, 11, '#efe6d4'], [-15, 10, 13, '#dfe4ea'], [0, 11, 12, '#eadbd0'], [16, 9, 12, '#e6e1d6'], [32, 12, 11, '#d9dfd8']]
    .forEach(([z, w, h, c]) => neighbour(oppX, z, w, h, 10, c, Math.PI / 2));
  // Gegenüber: Tomorrowland-Flagge hängt aus einem Fenster (Haus bei z = 0, 1. OG)
  const flag = buildHangingFlag('/assets/tomorrowland-flagge.jpg', 2.8, 2.1);
  flag.rotation.y = Math.PI / 2;
  flag.position.set(oppX + 0.08, 4.2 - 1.1, -0.9);
  envGroup.add(flag);
  // Im Fenster darüber (2. OG) schaut Tim heraus
  const tim = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 1.5),
    new THREE.MeshStandardMaterial({ map: loadImageTexture('/assets/tim-fenster.jpg'), roughness: 0.4 }));
  tim.rotation.y = Math.PI / 2;
  tim.position.set(oppX + 0.03, 4.2 + 0.75, -0.9);
  envGroup.add(tim);

  // Autos: geparkt am Rand gegenüber, zwei fahren vorbei
  const lane = roadW / 4;
  [[8, 0x8a8f96], [16, 0x1d2a44], [-8, 0xb8bcc2]]
    .forEach(([z, c]) => { const car = buildCar(c); car.position.set(roadX - roadW / 2 - 1.2, 0, z); envGroup.add(car); });
  [[roadX + lane, -1, 0x1a1c20, 9, 0], [roadX - lane, 1, 0xc81e2a, 11, 45], [roadX + lane, -1, 0xeeeeee, 8, 70]].forEach(([x, dir, c, v, z0], i) => {
    const car = buildCar(c);
    car.rotation.y = dir < 0 ? Math.PI : 0;
    if (carPositions[i] === undefined) carPositions[i] = 60 - z0;
    car.position.set(x, 0, carPositions[i]);
    envGroup.add(car);
    envAnimators.push((dt) => {
      car.position.z += dir * v * dt;
      if (car.position.z < -90) car.position.z = 60;
      if (car.position.z > 60) car.position.z = -90;
      carPositions[i] = car.position.z;
    });
  });
}

/* -------------------------- WANDHALTERUNG (FESTINSTALLATION) --------------- */
// Schwarzes Stahlgestell wie im Foto: Rahmen im 960-mm-Raster, waagerechte
// Flachstähle, zwei senkrechte Streben je Feld mit Empfangskarte und Netzteilen.
function buildWallBracket(totalWidth, totalHeight, centerY) {
  const L = getLayout();
  const g = new THREE.Group();
  const steel = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.7, metalness: 0.1 });
  const zBack = festHallWallZ(), zFront = -0.09;
  const zMid = (zBack + zFront) / 2, dz = zFront - zBack;
  const x0 = -totalWidth / 2, y0 = centerY - totalHeight / 2;
  // Felder = einzelne Kabinette (960 × 960 oder 640 × 480)
  const cells = [];
  let cx = x0;
  L.colWidths.forEach((w, i) => {
    const h = L.colPanelH[i], n = Math.round(totalHeight / h);
    for (let j = 0; j < n; j++) cells.push({ x: cx + w / 2, y: y0 + (j + 0.5) * h, w, h });
    cx += w;
  });
  // Kastenprofile: jedes Kabinett hat einen eigenen tiefen Rahmen (wie auf den Fotos)
  const prof = 0.04;
  cells.forEach((c) => {
    [[c.w, prof, c.x, c.y - c.h / 2 + prof / 2], [c.w, prof, c.x, c.y + c.h / 2 - prof / 2],
     [prof, c.h - 2 * prof, c.x - c.w / 2 + prof / 2, c.y], [prof, c.h - 2 * prof, c.x + c.w / 2 - prof / 2, c.y]].forEach(([w, h, x, y]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w - 0.004, h - 0.004, dz), steel);
      m.position.set(x, y, zMid);
      g.add(m);
    });
  });
  // Bauteile je Feld, auf die Feldgröße skaliert (Maße bezogen auf 960 × 960)
  const _s = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler();
  const inst = (geo, mat, perCell, place) => {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(1, cells.length * perCell));
    let k = 0;
    cells.forEach((c) => {
      const kx = c.w / 0.96, ky = c.h / 0.96;
      place((px, py, pz, sx = 1, sy = 1, rz = 0) => {
        _q.setFromEuler(_e.set(0, 0, rz));
        _m4.compose(_p.set(c.x + px * kx, c.y + py * ky, pz), _q, _s.set(sx, sy, 1));
        mesh.setMatrixAt(k++, _m4);
      }, kx, ky, c);
    });
    mesh.count = k;
    g.add(mesh);
  };
  // Flachstähle mit Lochreihen (Halter für die LED-Module) und zwei senkrechte U-Profile
  const flatTex = canvasTexture(512, 16, (ctx, W, H) => {
    ctx.fillStyle = '#121214'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#050506';
    for (let x = 16; x < W; x += 42) { ctx.beginPath(); ctx.arc(x, H * 0.3, 2.2, 0, Math.PI * 2); ctx.arc(x, H * 0.72, 2.2, 0, Math.PI * 2); ctx.fill(); }
  });
  const flatMat = new THREE.MeshStandardMaterial({ map: flatTex, roughness: 0.55, metalness: 0.25 });
  inst(new THREE.BoxGeometry(0.92, 0.03, 0.006), flatMat, 6, (put, kx, ky, c) => {
    const flats = c.h > 0.5 ? [-0.36, -0.22, -0.08, 0.08, 0.22, 0.36] : [-0.3, 0, 0.3];
    flats.forEach((f) => put(0, f, zFront - 0.004, (c.w - 0.06) / 0.92, 1));
  });
  inst(new THREE.BoxGeometry(0.045, 0.92, 0.05), steel, 2,
    (put, kx, ky, c) => [-0.17, 0.17].forEach((f) => put(f, 0, zBack + 0.03, 1, (c.h - 0.06) / 0.92)));
  // Netzteile: silbern mit Lüftungsschlitzen, zwei je U-Profil (beim 640er eins)
  const psuTex = canvasTexture(64, 160, (ctx, W, H) => {
    ctx.fillStyle = '#c9ccd1'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#5a5e64';
    for (let y = 18; y < H - 30; y += 9) for (let x = 8; x < W - 8; x += 16) ctx.fillRect(x, y, 10, 4);
    ctx.fillStyle = '#f2f2f2'; ctx.fillRect(10, H - 26, W - 20, 14);
    ctx.fillStyle = '#2a6ad1'; ctx.fillRect(6, 4, W - 12, 6);
  });
  const psuMat = new THREE.MeshStandardMaterial({ map: psuTex, roughness: 0.4, metalness: 0.5 });
  inst(new THREE.BoxGeometry(0.075, 0.19, 0.035), psuMat, 4, (put, kx, ky, c) => [-0.17, 0.17].forEach((f) => {
    if (c.h > 0.5) { put(f, 0.2, zFront - 0.03); put(f, -0.14, zFront - 0.03); }
    else put(f, 0.05, zFront - 0.03, 1, 0.75);
  }));
  // Empfangskarte (grüne Platine) am linken Profil
  const pcbTex = canvasTexture(64, 96, (ctx, W, H) => {
    ctx.fillStyle = '#1f6b3a'; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#111'; ctx.fillRect(18, 30, 26, 22); ctx.fillRect(8, 64, 14, 10);
    ctx.fillStyle = '#d9c46a'; for (let x = 4; x < W - 4; x += 6) ctx.fillRect(x, 4, 3, 8);
    ctx.fillStyle = '#2a7be0'; ctx.fillRect(40, 70, 18, 14);
  });
  inst(new THREE.BoxGeometry(0.1, 0.14, 0.01), new THREE.MeshStandardMaterial({ map: pcbTex, roughness: 0.6 }), 1,
    (put, kx, ky, c) => put(-0.17, c.h > 0.5 ? -0.36 : -0.3, zFront - 0.025, 1, c.h > 0.5 ? 1 : 0.8));
  // Flachbandkabel (grau) und Strombündel (rot/schwarz) mit weißen Steckern
  inst(new THREE.BoxGeometry(0.03, 0.36, 0.003), new THREE.MeshStandardMaterial({ color: 0x8f9297, roughness: 0.8 }), 2, (put, kx, ky, c) => {
    if (c.h > 0.5) { put(-0.03, -0.12, zFront - 0.012, 1, 1, -0.9); put(0.06, 0.1, zFront - 0.012, 1, 1, 0.7); }
    else put(0, -0.05, zFront - 0.012, 0.8, 0.45, -1.1);
  });
  const red = new THREE.MeshStandardMaterial({ color: 0xc8261e, roughness: 0.6 }), black = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.6 });
  [[red, 0], [black, 0.008]].forEach(([mat, off]) => inst(new THREE.BoxGeometry(0.3, 0.006, 0.006), mat, 2,
    (put, kx, ky, c) => { put(-0.02, (c.h > 0.5 ? 0.31 : 0.2) + off, zFront - 0.015, 1, 1, 0.12); put(0.02, (c.h > 0.5 ? -0.27 : -0.18) + off, zFront - 0.015, 1, 1, -0.1); }));
  inst(new THREE.BoxGeometry(0.02, 0.012, 0.012), new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.5 }), 4,
    (put, kx, ky, c) => [[-0.32, 0.28], [0.32, 0.33], [-0.3, -0.25], [0.3, -0.29]].forEach(([x, y]) => put(x, c.h > 0.5 ? y : y * 0.65, zFront - 0.012)));
  // Eckbleche mit Wandschraube
  const plateMat = new THREE.MeshStandardMaterial({ color: 0x1d1e20, roughness: 0.5, metalness: 0.3 });
  const boltMat = new THREE.MeshStandardMaterial({ color: 0xb4b6bb, roughness: 0.3, metalness: 0.9 });
  const corners = (put, kx, ky, c) => [[-1, -1], [-1, 1], [1, -1], [1, 1]].forEach(([sx, sy]) =>
    put(sx * (c.w / 2 - 0.075) / kx, sy * (c.h / 2 - 0.075) / ky, zBack + 0.006, 1, 1, Math.PI / 4));
  inst(new THREE.BoxGeometry(0.09, 0.09, 0.004), plateMat, 4, corners);
  inst(new THREE.CylinderGeometry(0.014, 0.014, 0.02, 10).rotateX(Math.PI / 2), boltMat, 4, corners);
  supportGroup.add(g);
}

/* -------------------------- CUSTOM ORBIT CONTROLS ------------------------ */
/* Ein Finger / Maus = Rotieren, zwei Finger = Pinch-Zoom, Mausrad = Zoom (Desktop) */

const orbit = { theta: 0.25, phi: 1.15, radius: 13, target: new THREE.Vector3(0, 1.6, 0) };
// Je größer die Wand, desto weiter darf man zurückgehen
function maxOrbitRadius() {
  const { panelW, panelH } = getPanelDims();
  return Math.max(IS_FEST && state.location === 'outdoor' ? 36 : 24, state.personDist + 12, Math.max(state.cols * panelW, state.rows * panelH) * 2.2);
}
let isDragging = false, lastX = 0, lastY = 0;
const activePointers = new Map();
let pinchStartDist = null, pinchStartRadius = null;

function pinchDistance() {
  const pts = [...activePointers.values()];
  return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
}

canvas.addEventListener('pointerdown', (e) => {
  canvas.setPointerCapture(e.pointerId);
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (activePointers.size === 1) {
    isDragging = true; lastX = e.clientX; lastY = e.clientY;
  } else if (activePointers.size === 2) {
    isDragging = false;
    pinchStartDist = pinchDistance();
    pinchStartRadius = orbit.radius;
  }
});
function releasePointer(e) {
  activePointers.delete(e.pointerId);
  if (activePointers.size < 2) pinchStartDist = null;
  if (activePointers.size === 0) isDragging = false;
}
window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);
window.addEventListener('pointermove', (e) => {
  if (!activePointers.has(e.pointerId)) return;
  activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

  if (activePointers.size === 2 && pinchStartDist) {
    const dist = pinchDistance();
    const scale = pinchStartDist / dist;
    orbit.radius = Math.min(Math.max(pinchStartRadius * scale, 1.2), maxOrbitRadius());
    return;
  }
  if (!isDragging) return;
  const dx = e.clientX - lastX, dy = e.clientY - lastY;
  lastX = e.clientX; lastY = e.clientY;
  orbit.theta -= dx * 0.006;
  // Festinstallation hängt an der Hallenwand: nicht hinter die Wand drehen
  orbit.phi = Math.min(Math.max(orbit.phi - dy * 0.006, 0.4), 1.5);
});
canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  orbit.radius = Math.min(Math.max(orbit.radius + e.deltaY * 0.01 * Math.max(orbit.radius / 8, 0.25), 1.2), maxOrbitRadius());
}, { passive: false });

// Die Kamera folgt der Maus weich nach (statt ruckartig bei jedem Mausevent).
const view = { theta: orbit.theta, phi: orbit.phi, radius: orbit.radius, target: orbit.target.clone() };
function updateCamera(dt) {
  const k = 1 - Math.exp(-dt * 14);
  view.theta += (orbit.theta - view.theta) * k;
  view.phi += (orbit.phi - view.phi) * k;
  view.radius += (orbit.radius - view.radius) * k;
  view.target.lerp(orbit.target, k);
  const { theta, phi, radius, target } = view;
  camera.position.x = target.x + radius * Math.sin(phi) * Math.sin(theta);
  camera.position.y = target.y + radius * Math.cos(phi);
  camera.position.z = target.z + radius * Math.sin(phi) * Math.cos(theta);
  camera.lookAt(target);
}

/* ------------------------------ LED TEXTURE ------------------------------ */

// Pixel-Maske: Eine Textur-Kachel entspricht 0,5 × 0,5 m Wandfläche und enthält
// so viele LED-Punkte, wie ein echtes Panel mit diesem Pitch hat (500 mm / Pitch).
// Sie wird per Multiplikation über den Wandinhalt gelegt: weiß = LED, dunkel = Fuge.
const MASK_GAP = '#262628';
const TILE_M = 0.5;
const ledTextureCache = {};
const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();
function makeLedTexture(pitchMm) {
  if (ledTextureCache[pitchMm]) return ledTextureCache[pitchMm];
  const dotsPerSide = Math.round((TILE_M * 1000) / pitchMm);
  const size = 2048;
  const step = size / dotsPerSide;
  const cnv = document.createElement('canvas');
  cnv.width = cnv.height = size;
  const ctx = cnv.getContext('2d');
  ctx.fillStyle = MASK_GAP;
  ctx.fillRect(0, 0, size, size);

  // Einen LED-Punkt einmal zeichnen und dann stempeln (schneller als je ein Gradient).
  const dotPx = Math.max(2, Math.ceil(step));
  const dot = document.createElement('canvas');
  dot.width = dot.height = dotPx;
  const dctx = dot.getContext('2d');
  const r = dotPx * 0.42;
  const grad = dctx.createRadialGradient(dotPx / 2, dotPx / 2, 0, dotPx / 2, dotPx / 2, r);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.7, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  dctx.fillStyle = grad;
  dctx.beginPath();
  dctx.arc(dotPx / 2, dotPx / 2, r, 0, Math.PI * 2);
  dctx.fill();

  for (let y = 0; y < dotsPerSide; y++) {
    for (let x = 0; x < dotsPerSide; x++) {
      ctx.globalAlpha = 0.85 + Math.random() * 0.15;
      ctx.drawImage(dot, x * step + (step - dotPx) / 2, y * step + (step - dotPx) / 2);
    }
  }
  ctx.globalAlpha = 1;
  // Eigene Mipmaps: Sobald die LED-Punkte aus der Entfernung nicht mehr einzeln
  // erkennbar sind, blendet die Maske in Weiß über. So bleibt die Wand beim
  // Rauszoomen genauso hell wie aus der Nähe (wie beim echten Hinsehen).
  const mipmaps = [cnv];
  let prev = cnv, level = 0;
  while (prev.width > 1) {
    level++;
    const w = Math.max(1, prev.width >> 1);
    const c = document.createElement('canvas');
    c.width = c.height = w;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = true;
    x.drawImage(prev, 0, 0, w, w);
    const dotTexels = step / Math.pow(2, level);
    const fade = clamp((7 - dotTexels) / 6, 0, 1);
    if (fade > 0) {
      x.globalAlpha = fade;
      x.fillStyle = '#ffffff';
      x.fillRect(0, 0, w, w);
      x.globalAlpha = 1;
    }
    mipmaps.push(c);
    prev = c;
  }
  const tex = new THREE.CanvasTexture(cnv);
  tex.mipmaps = mipmaps;
  tex.generateMipmaps = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAnisotropy;
  ledTextureCache[pitchMm] = tex;
  return tex;
}

/* ----------------------------- WANDINHALT ------------------------------- */
// Der Inhalt wird jedes Frame in ein Canvas gezeichnet, das genau das
// Seitenverhältnis der Wand hat, und als Textur auf die Wand gelegt.

const content = {
  canvas: document.createElement('canvas'),
  texture: null,
  media: null,      // HTMLImageElement oder HTMLVideoElement (eigene Datei)
  mediaUrl: null
};
content.texture = new THREE.CanvasTexture(content.canvas);
content.texture.encoding = THREE.sRGBEncoding;
content.texture.anisotropy = maxAnisotropy;

function sizeContentCanvas(totalWidth, totalHeight) {
  const w = 1280;
  const h = Math.round(clamp((w * totalHeight) / totalWidth, 160, 2048));
  if (content.canvas.width !== w || content.canvas.height !== h) {
    content.canvas.width = w;
    content.canvas.height = h;
    content.texture.dispose();
  }
}

function drawCover(ctx, el, W, H) {
  const iw = el.videoWidth || el.naturalWidth || el.width;
  const ih = el.videoHeight || el.naturalHeight || el.height;
  if (!iw || !ih) return;
  const scale = Math.max(W / iw, H / ih);
  const dw = iw * scale, dh = ih * scale;
  ctx.drawImage(el, (W - dw) / 2, (H - dh) / 2, dw, dh);
}

// LEDWALL-360-Logo als Bild. Ein Video lieferte auf manchen Handys (v. a. iPhone)
// nur schwarze Frames, die Bewegung kommt ohnehin aus der Canvas-Animation.
const logoImage = new Image();
logoImage.src = '/assets/ledwall360-logo.jpg';
function logoSource() {
  if (logoImage.complete && logoImage.naturalWidth) return [logoImage, logoImage.naturalWidth, logoImage.naturalHeight];
  return null;
}

// Pinker Verlauf mit langsam rotierenden Lichtstrahlen (Werbung und Logo)
function promoBackground(ctx, W, H, t) {
  const sway = 0.5 + 0.5 * Math.sin(t * 0.3);
  const bg = ctx.createLinearGradient(W * (0.2 * sway), 0, W, H);
  bg.addColorStop(0, '#e7007f');
  bg.addColorStop(1, '#5a0032');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H * 0.45);
  ctx.rotate(t * 0.08);
  ctx.fillStyle = 'rgba(255,255,255,0.07)';
  for (let i = 0; i < 12; i++) {
    ctx.rotate(Math.PI / 6);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W, -W * 0.12); ctx.lineTo(W, W * 0.12); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

const motifs = {
  // Kräftiges Pink (LEDWALL 360) mit weichen, langsam wandernden Lichtflächen
  pink(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#2b0019');
    bg.addColorStop(0.5, '#6e003c');
    bg.addColorStop(1, '#22001a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';
    const blobs = [
      { c: '231,0,127', fx: 0.07, fy: 0.05, px: 0.0, py: 1.0, r: 0.8, a: 0.55 },
      { c: '255,70,170', fx: 0.05, fy: 0.08, px: 2.1, py: 0.3, r: 0.55, a: 0.4 },
      { c: '150,0,255', fx: 0.04, fy: 0.06, px: 4.0, py: 2.2, r: 0.6, a: 0.3 },
      { c: '255,0,90', fx: 0.06, fy: 0.04, px: 5.2, py: 3.7, r: 0.5, a: 0.35 }
    ];
    const R = Math.max(W, H);
    blobs.forEach((b) => {
      const x = W * (0.5 + 0.45 * Math.sin(t * b.fx * 2 + b.px));
      const y = H * (0.5 + 0.45 * Math.cos(t * b.fy * 2 + b.py));
      const r = R * b.r * (0.9 + 0.1 * Math.sin(t * 0.25 + b.px));
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${b.c},${b.a})`);
      g.addColorStop(1, `rgba(${b.c},0)`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    });
    // feiner Lichtstreifen, der langsam diagonal durchläuft
    const sx = ((t * 0.06) % 1.6 - 0.3) * W;
    const sg = ctx.createLinearGradient(sx - W * 0.15, 0, sx + W * 0.15, H);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, 'rgba(255,180,220,0.10)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
  },

  // Bewegter Werbungs-Hintergrund mit schwebendem LEDWALL-360-Logo
  logo(ctx, W, H, t) {
    promoBackground(ctx, W, H, t);
    const src = logoSource();
    if (!src) return;
    const [v, vw, vh] = src;
    const pulse = 1 + 0.05 * Math.sin(t * 0.5);
    const scale = Math.min((W * 0.72) / vw, (H * 0.72) / vh) * pulse;
    const dw = vw * scale, dh = vh * scale;
    const cx = W / 2 + Math.sin(t * 0.35) * W * 0.05;
    const cy = H / 2 + Math.sin(t * 0.55 + 1) * H * 0.06;
    // dunklere Zone hinter dem Logo, damit die pinke "360" nicht im Hintergrund verschwindet
    const shade = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(dw, dh) * 0.62);
    shade.addColorStop(0, 'rgba(14,0,8,0.78)');
    shade.addColorStop(0.65, 'rgba(14,0,8,0.45)');
    shade.addColorStop(1, 'rgba(14,0,8,0)');
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, W, H);
    // "screen" blendet den schwarzen Videohintergrund aus, das Logo bleibt stehen
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(v, cx - dw / 2, cy - dh / 2, dw, dh);
    ctx.globalCompositeOperation = 'source-over';
  },

  promo(ctx, W, H, t) {
    promoBackground(ctx, W, H, t);
    const pulse = 1 + 0.07 * Math.sin(t * 2.2);
    const fs = Math.min(W * 0.16, H * 0.42) * pulse;
    const bob = Math.sin(t * 1.1) * H * 0.03;
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `800 ${fs}px Inter, Arial, sans-serif`;
    ctx.fillText('SALE −30 %', W / 2, H * 0.42 + bob);
    // Laufschrift
    const bandH = Math.max(H * 0.16, 28);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, H - bandH, W, bandH);
    ctx.fillStyle = '#e7007f';
    ctx.font = `700 ${bandH * 0.5}px Inter, Arial, sans-serif`;
    ctx.textAlign = 'left';
    const msg = tr('Neue Kollektion  ·  Jetzt im Store  ·  Nur diese Woche  ·  ', 'New collection  ·  In store now  ·  This week only  ·  ');
    const mw = ctx.measureText(msg).width;
    const off = -((t * 45) % mw);
    for (let x = off; x < W; x += mw) ctx.fillText(msg, x, H - bandH / 2);
  },

  // Spielstand wie auf einer modernen Hallen-Videowand: Teams mit Wappen, Ergebnis,
  // Spielzeit, Halbzeit, Zeitstrafen, Auszeiten und Sponsorenlaufband
  score(ctx, W, H, t) {
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#0a1024'); bg.addColorStop(0.5, '#121c3a'); bg.addColorStop(1, '#0a1024');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // feine Diagonalen im Hintergrund
    ctx.strokeStyle = 'rgba(255,255,255,0.035)'; ctx.lineWidth = Math.max(1, W / 400);
    for (let x = -H; x < W; x += W / 24) { ctx.beginPath(); ctx.moveTo(x, H); ctx.lineTo(x + H, 0); ctx.stroke(); }
    const bandH = Math.max(H * 0.12, 18);
    const u = Math.min(W / 16, (H - bandH) / 9);
    const cx = W / 2, cy = (H - bandH) / 2;
    const font = (w, s) => `${w} ${s}px Inter, Arial, sans-serif`;
    const pill = (x, y, w, h, r, fill) => {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    };
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    // Kopfzeile
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = font(700, u * 0.42);
    ctx.fillText(tr('HANDBALL  ·  HEIMSPIEL', 'HANDBALL  ·  HOME GAME'), cx, cy - u * 4.0);
    // Ergebnis zählt langsam hoch
    const goals = Math.floor(t / 7);
    const score = [14 + Math.floor((goals + 1) / 2) % 20, 12 + Math.floor(goals / 2) % 20];
    const teams = [['HEIM', 'TSV', '#d81e2a'], ['GAST', 'HSG', '#1f6fe0']];
    teams.forEach(([name, short, col], i) => {
      const s = i ? 1 : -1, tx = cx + s * u * 5.8;
      // Wappen
      ctx.save();
      ctx.shadowColor = col; ctx.shadowBlur = u * 0.6;
      ctx.beginPath(); ctx.arc(tx, cy - u * 1.9, u * 1.05, 0, Math.PI * 2); ctx.fillStyle = col; ctx.fill();
      ctx.restore();
      ctx.lineWidth = u * 0.1; ctx.strokeStyle = 'rgba(255,255,255,0.85)'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = font(800, u * 0.62); ctx.fillText(short, tx, cy - u * 1.9);
      ctx.font = font(800, u * 0.7); ctx.fillText(name, tx, cy - u * 0.25);
      // Tore
      pill(cx + s * u * 2.55 - u * 1.75, cy - u * 3.2, u * 3.5, u * 3.3, u * 0.35, 'rgba(255,255,255,0.07)');
      ctx.save(); ctx.shadowColor = 'rgba(255,255,255,0.5)'; ctx.shadowBlur = u * 0.4;
      ctx.fillStyle = '#ffffff'; ctx.font = font(800, u * 2.6);
      ctx.fillText(String(score[i]), cx + s * u * 2.55, cy - u * 1.5);
      ctx.restore();
      // Auszeiten (Punkte) und Zeitstrafen
      for (let k = 0; k < 3; k++) {
        ctx.beginPath(); ctx.arc(tx - u * 0.6 + k * u * 0.6, cy + u * 0.55, u * 0.16, 0, Math.PI * 2);
        ctx.fillStyle = k < 1 + i ? '#ffc928' : 'rgba(255,255,255,0.18)'; ctx.fill();
      }
      const pens = i ? [['21', 21 - (t % 21)]] : [['8', 42 - (t % 42)], ['6', 64 - (t % 64)]];
      pens.forEach(([nr, sec], k) => {
        const py = cy + u * 1.45 + k * u * 0.78, px = tx - u * 1.5;
        pill(px, py - u * 0.3, u * 3, u * 0.6, u * 0.12, 'rgba(224,20,30,0.85)');
        ctx.fillStyle = '#fff'; ctx.font = font(700, u * 0.38);
        ctx.fillText(`#${nr}`, px + u * 0.5, py);
        ctx.fillText(`2'  ${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`, px + u * 1.9, py);
      });
    });
    ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.font = font(800, u * 1.6); ctx.fillText(':', cx, cy - u * 1.65);
    // Spielzeit und Halbzeit
    const secs = Math.floor(1563 + t);
    const time = `${String(Math.floor(secs / 60) % 60).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
    pill(cx - u * 2.3, cy + u * 1.0, u * 4.6, u * 1.7, u * 0.85, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = '#ffc928'; ctx.font = font(800, u * 1.15); ctx.fillText(time, cx, cy + u * 1.88);
    ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = font(700, u * 0.42); ctx.fillText(tr('2. HALBZEIT', '2ND HALF'), cx, cy + u * 3.25);
    // Sponsorenlaufband
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, H - bandH, W, bandH);
    ctx.fillStyle = '#e7007f'; ctx.fillRect(0, H - bandH, W, Math.max(2, bandH * 0.08));
    ctx.fillStyle = '#16181d'; ctx.font = font(800, bandH * 0.45); ctx.textAlign = 'left';
    const msg = 'LEDWALL 360   ·   BEMOTION 360°   ·   NEW CHAPTER   ·   DEINE WERBUNG HIER   ·   ';
    const mw = ctx.measureText(msg).width;
    const off = -((t * 60) % mw);
    for (let x = off; x < W; x += mw) ctx.fillText(msg, x, H - bandH / 2 + bandH * 0.04);
  },

  // Werbung Outdoor: Urlaubsmotiv mit Strand, Meer und Palme
  travel(ctx, W, H, t) {
    const horizon = H * 0.56;
    const sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#1d8fe0'); sky.addColorStop(1, '#9fd8f7');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, W, horizon);
    // Sonne mit Schein
    const sx = W * 0.78, sy = H * 0.2, sr = Math.min(W, H) * 0.09;
    const glow = ctx.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 3.2);
    glow.addColorStop(0, 'rgba(255,240,170,0.9)'); glow.addColorStop(1, 'rgba(255,240,170,0)');
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = '#fff6c4'; ctx.beginPath(); ctx.arc(sx, sy, sr, 0, Math.PI * 2); ctx.fill();
    // Wolken
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    [[0.18, 0.16, 1], [0.45, 0.1, 0.8]].forEach(([cx, cy, k]) => {
      const x = ((cx * W + t * W * 0.01 * k) % (W * 1.2)) - W * 0.1, y = cy * H, r = H * 0.045 * k;
      [[0, 0, 1], [r * 1.1, -r * 0.4, 1.2], [r * 2.2, 0, 0.9]].forEach(([dx, dy, s]) => { ctx.beginPath(); ctx.arc(x + dx, y + dy, r * s, 0, Math.PI * 2); ctx.fill(); });
    });
    // Meer mit Wellen
    const sea = ctx.createLinearGradient(0, horizon, 0, H * 0.78);
    sea.addColorStop(0, '#0a7fb8'); sea.addColorStop(1, '#2cc3d6');
    ctx.fillStyle = sea; ctx.fillRect(0, horizon, W, H * 0.22);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'; ctx.lineWidth = Math.max(1, H * 0.004);
    for (let i = 0; i < 7; i++) {
      const y = horizon + H * 0.03 * (i + 1), off = Math.sin(t * 0.8 + i) * W * 0.02;
      ctx.beginPath();
      for (let x = -W * 0.1; x < W * 1.1; x += W * 0.12) { ctx.moveTo(x + off + i * 13, y); ctx.lineTo(x + off + i * 13 + W * 0.05, y); }
      ctx.stroke();
    }
    // Strand
    const sand = ctx.createLinearGradient(0, H * 0.76, 0, H);
    sand.addColorStop(0, '#f2dcae'); sand.addColorStop(1, '#e6c48a');
    ctx.fillStyle = sand;
    ctx.beginPath(); ctx.moveTo(0, H * 0.8);
    ctx.quadraticCurveTo(W * 0.5, H * (0.74 + 0.01 * Math.sin(t)), W, H * 0.79); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    // Palme links
    const px = W * 0.12, base = H * 0.95, top = H * 0.3;
    ctx.strokeStyle = '#7a5530'; ctx.lineWidth = Math.max(4, W * 0.014); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(px, base); ctx.quadraticCurveTo(px + W * 0.05, H * 0.6, px + W * 0.03, top); ctx.stroke();
    ctx.fillStyle = '#1f7a3a';
    for (let i = 0; i < 6; i++) {
      const a = -Math.PI * 0.95 + i * (Math.PI * 1.1 / 5) + Math.sin(t * 1.3 + i) * 0.04, len = W * 0.11;
      const tx = px + W * 0.03, ty = top;
      ctx.beginPath(); ctx.moveTo(tx, ty);
      ctx.quadraticCurveTo(tx + Math.cos(a - 0.3) * len * 0.6, ty + Math.sin(a - 0.3) * len * 0.6 - H * 0.03, tx + Math.cos(a) * len, ty + Math.sin(a) * len + H * 0.06);
      ctx.quadraticCurveTo(tx + Math.cos(a + 0.3) * len * 0.5, ty + Math.sin(a + 0.3) * len * 0.5, tx, ty);
      ctx.fill();
    }
    // Text
    const u = Math.min(W / 16, H / 9);
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,40,80,0.45)'; ctx.shadowBlur = u * 0.3;
    ctx.font = `800 ${u * 1.25}px Inter, Arial, sans-serif`;
    ctx.fillText(tr('SOMMER.', 'SUMMER.'), W * 0.3, H * 0.24);
    ctx.fillText(tr('SONNE. MEER.', 'SUN. SEA.'), W * 0.3, H * 0.24 + u * 1.3);
    ctx.shadowBlur = 0;
    ctx.font = `600 ${u * 0.55}px Inter, Arial, sans-serif`;
    ctx.fillText(tr('Last Minute in den Süden', 'Last minute to the sun'), W * 0.3, H * 0.24 + u * 2.2);
    // Button
    const bw = u * 3.6, bh = u * 0.85, bx = W * 0.3, by = H * 0.86 - bh;
    ctx.fillStyle = '#e7007f';
    ctx.beginPath(); ctx.moveTo(bx + bh / 2, by); ctx.arcTo(bx + bw, by, bx + bw, by + bh, bh / 2); ctx.arcTo(bx + bw, by + bh, bx, by + bh, bh / 2);
    ctx.arcTo(bx, by + bh, bx, by, bh / 2); ctx.arcTo(bx, by, bx + bw, by, bh / 2); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${u * 0.42}px Inter, Arial, sans-serif`;
    ctx.fillText(tr('JETZT BUCHEN', 'BOOK NOW'), bx + bw / 2, by + bh / 2);
  },

  custom(ctx, W, H, t) {
    ctx.fillStyle = '#000';
    ctx.fillRect(0, 0, W, H);
    if (content.media) drawCover(ctx, content.media, W, H);
  }
};

function drawContent(t) {
  const ctx = content.canvas.getContext('2d');
  const W = content.canvas.width, H = content.canvas.height;
  // Festinstallation Outdoor: „Werbung“ zeigt ein Urlaubsmotiv
  const key = IS_FEST && state.location === 'outdoor' && state.content === 'promo' ? 'travel' : state.content;
  (motifs[key] || motifs.logo)(ctx, W, H, t);
  content.texture.needsUpdate = true;
}

/* ------------------------------ WALL BUILDING ----------------------------- */

const wallGroup = new THREE.Group();
scene.add(wallGroup);
const supportGroup = new THREE.Group();
scene.add(supportGroup);

let seamMaterial;

function curvedPoint(u, v, totalWidth, totalHeight, bendDeg) {
  // u,v in [0,1]. Bend only along horizontal axis (x/z), like real flex/curtain panels.
  const y = (v - 0.5) * totalHeight;
  if (Math.abs(bendDeg) < 0.5) {
    return { x: (u - 0.5) * totalWidth, y, z: 0, nx: 0, ny: 0, nz: 1 };
  }
  const angleTotal = (bendDeg * Math.PI) / 180;
  const sign = angleTotal > 0 ? 1 : -1;
  const absAngle = Math.abs(angleTotal);
  const radius = totalWidth / absAngle;
  const theta = (u - 0.5) * absAngle;
  const x = radius * Math.sin(theta);
  const z = -sign * radius * (1 - Math.cos(theta));
  // outward normal points from curvature center (0,0,-sign*radius) toward (x,z)
  const cz = -sign * radius;
  let nX = x - 0, nZ = z - cz;
  const len = Math.hypot(nX, nZ) || 1;
  nX /= len; nZ /= len;
  return { x, y, z, nx: nX, ny: 0, nz: nZ };
}

function buildWallMeshes() {
  wallGroup.clear();

  const L = getLayout();
  const cols = L.cols, rows = L.rowHeights.length;
  const totalWidth = L.totalWidth;
  const totalHeight = L.totalHeight;
  const rowEdges = [0];
  L.rowHeights.forEach((h) => rowEdges.push(rowEdges[rowEdges.length - 1] + h));
  const colEdges = [0];
  (L.colWidths || Array(cols).fill(totalWidth / cols)).forEach((w) => colEdges.push(colEdges[colEdges.length - 1] + w));
  // Waagerechte Fuge nur dort, wo in dieser Spalte ein Panel endet (960er über zwei 0,48-m-Reihen)
  const hSeam = (i, j) => !L.colPanelH || j === 0 || j === rows
    || Math.abs(rowEdges[j] / L.colPanelH[i] - Math.round(rowEdges[j] / L.colPanelH[i])) < 1e-6;
  const bend = 0; // nur starre Panels
  const thickness = 0.09;

  const segX = cols, segY = rows;
  const frontPos = [], backPos = [], uvs = [];
  const gridPoints = [];

  for (let j = 0; j <= segY; j++) {
    const row = [];
    for (let i = 0; i <= segX; i++) {
      const u = colEdges[i] / totalWidth, v = rowEdges[j] / totalHeight;
      const p = curvedPoint(u, v, totalWidth, totalHeight, bend);
      row.push(p);
    }
    gridPoints.push(row);
  }

  const idx = (i, j) => j * (segX + 1) + i;
  const frontIndices = [], backIndices = [];

  for (let j = 0; j <= segY; j++) {
    for (let i = 0; i <= segX; i++) {
      const p = gridPoints[j][i];
      frontPos.push(p.x, p.y, p.z);
      backPos.push(p.x - p.nx * thickness, p.y - p.ny * thickness, p.z - p.nz * thickness);
      uvs.push(colEdges[i] / totalWidth, rowEdges[j] / totalHeight);
    }
  }
  for (let j = 0; j < segY; j++) {
    for (let i = 0; i < segX; i++) {
      const a = idx(i, j), b = idx(i + 1, j), c = idx(i + 1, j + 1), d = idx(i, j + 1);
      frontIndices.push(a, b, c, a, c, d);
      backIndices.push(a, c, b, a, d, c);
    }
  }

  const frontGeo = new THREE.BufferGeometry();
  frontGeo.setAttribute('position', new THREE.Float32BufferAttribute(frontPos, 3));
  frontGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  frontGeo.setIndex(frontIndices);
  frontGeo.computeVertexNormals();

  const backGeo = new THREE.BufferGeometry();
  backGeo.setAttribute('position', new THREE.Float32BufferAttribute(backPos, 3));
  backGeo.setIndex(backIndices);
  backGeo.computeVertexNormals();

  sizeContentCanvas(totalWidth, totalHeight);

  const contentMat = new THREE.MeshBasicMaterial({ map: content.texture, toneMapped: false });
  // Etwas mehr Sättigung und Helligkeit, damit die Wand wie ein echtes LED-Bild leuchtet
  contentMat.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      float ledLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      diffuseColor.rgb = clamp(mix(vec3(ledLuma), diffuseColor.rgb, 1.3) * 1.15, 0.0, 1.0);`);
  };
  const frontMesh = new THREE.Mesh(frontGeo, contentMat);
  wallGroup.add(frontMesh);

  const mask = makeLedTexture(state.pitch);
  mask.repeat.set(totalWidth / TILE_M, totalHeight / TILE_M);
  const maskMat = new THREE.MeshBasicMaterial({
    map: mask, transparent: true, premultipliedAlpha: true,
    blending: THREE.MultiplyBlending, depthWrite: false
  });
  const maskMesh = new THREE.Mesh(frontGeo.clone(), maskMat);
  maskMesh.position.z += 0.0015;
  wallGroup.add(maskMesh);

  const backMat = new THREE.MeshStandardMaterial({
    color: state.gob ? 0x1c1c1f : 0x161618,
    roughness: 0.6,
    metalness: 0.3
  });
  const backMesh = new THREE.Mesh(backGeo, backMat);
  wallGroup.add(backMesh);

  // Perimeter side ribbon for a sense of physical depth
  const sidePos = [];
  function pushQuad(pA, pB, pA2, pB2) {
    sidePos.push(pA.x, pA.y, pA.z, pB.x, pB.y, pB.z, pB2.x, pB2.y, pB2.z);
    sidePos.push(pA.x, pA.y, pA.z, pB2.x, pB2.y, pB2.z, pA2.x, pA2.y, pA2.z);
  }
  function backOf(p) { return { x: p.x - p.nx * thickness, y: p.y - p.ny * thickness, z: p.z - p.nz * thickness }; }
  for (let i = 0; i < segX; i++) { // bottom & top edges
    const b1 = gridPoints[0][i], b2 = gridPoints[0][i + 1];
    pushQuad(b1, b2, backOf(b1), backOf(b2));
    const t1 = gridPoints[segY][i], t2 = gridPoints[segY][i + 1];
    pushQuad(t2, t1, backOf(t2), backOf(t1));
  }
  for (let j = 0; j < segY; j++) { // left & right edges
    const l1 = gridPoints[j][0], l2 = gridPoints[j + 1][0];
    pushQuad(l2, l1, backOf(l2), backOf(l1));
    const r1 = gridPoints[j][segX], r2 = gridPoints[j + 1][segX];
    pushQuad(r1, r2, backOf(r1), backOf(r2));
  }
  const sideGeo = new THREE.BufferGeometry();
  sideGeo.setAttribute('position', new THREE.Float32BufferAttribute(sidePos, 3));
  sideGeo.computeVertexNormals();
  const sideMesh = new THREE.Mesh(sideGeo, backMat);
  wallGroup.add(sideMesh);

  // Panel-Fugen als echte 3D-Geometrie (statt dünner GL-Linien), damit sie auch
  // aus der Nähe klar erkennbar bleiben und nicht auf 1px zusammenschrumpfen.
  function buildSeamGeometry(points2D, hw) {
    const pos = [];
    function tangentAt(i, j) {
      let a, b;
      if (i === 0) { a = points2D[j][0]; b = points2D[j][1]; }
      else if (i === segX) { a = points2D[j][segX - 1]; b = points2D[j][segX]; }
      else { a = points2D[j][i - 1]; b = points2D[j][i + 1]; }
      const dx = b.x - a.x, dz = b.z - a.z;
      const len = Math.hypot(dx, dz) || 1;
      return { x: dx / len, z: dz / len };
    }
    // Vertikale Fugen (zwischen Spalten), Breite entlang der Wandkrümmung
    for (let i = 0; i <= segX; i++) {
      for (let j = 0; j < segY; j++) {
        const p1 = points2D[j][i], p2 = points2D[j + 1][i];
        const t1 = tangentAt(i, j), t2 = tangentAt(i, j + 1);
        const a1 = { x: p1.x + t1.x * hw, y: p1.y, z: p1.z + t1.z * hw };
        const a2 = { x: p1.x - t1.x * hw, y: p1.y, z: p1.z - t1.z * hw };
        const b1 = { x: p2.x + t2.x * hw, y: p2.y, z: p2.z + t2.z * hw };
        const b2 = { x: p2.x - t2.x * hw, y: p2.y, z: p2.z - t2.z * hw };
        pos.push(a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, b2.x, b2.y, b2.z);
        pos.push(a1.x, a1.y, a1.z, b2.x, b2.y, b2.z, a2.x, a2.y, a2.z);
      }
    }
    // Horizontale Fugen (zwischen Reihen), Breite in Y (Krümmung ist Y-invariant)
    for (let j = 0; j <= segY; j++) {
      for (let i = 0; i < segX; i++) {
        if (!hSeam(i, j)) continue;
        const p1 = points2D[j][i], p2 = points2D[j][i + 1];
        const a1 = { x: p1.x, y: p1.y + hw, z: p1.z };
        const a2 = { x: p1.x, y: p1.y - hw, z: p1.z };
        const b1 = { x: p2.x, y: p2.y + hw, z: p2.z };
        const b2 = { x: p2.x, y: p2.y - hw, z: p2.z };
        pos.push(a1.x, a1.y, a1.z, b1.x, b1.y, b1.z, b2.x, b2.y, b2.z);
        pos.push(a1.x, a1.y, a1.z, b2.x, b2.y, b2.z, a2.x, a2.y, a2.z);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    return geo;
  }

  const seamBias = 0.0035;
  const frontBiasedGrid = gridPoints.map(row => row.map(p => ({
    x: p.x + p.nx * seamBias, y: p.y + p.ny * seamBias, z: p.z + p.nz * seamBias
  })));
  const backBiasedGrid = gridPoints.map(row => row.map(p => ({
    x: p.x - p.nx * (thickness + seamBias), y: p.y - p.ny * (thickness + seamBias), z: p.z - p.nz * (thickness + seamBias)
  })));

  const seamGroup = new THREE.Group();
  const seamGeoFront = buildSeamGeometry(frontBiasedGrid, 0.011);
  seamMaterial = new THREE.MeshBasicMaterial({ color: 0x0a0a0c, side: THREE.DoubleSide });
  const seamMeshFront = new THREE.Mesh(seamGeoFront, seamMaterial);
  seamGroup.add(seamMeshFront);

  const seamGeoBack = buildSeamGeometry(backBiasedGrid, 0.009);
  const seamMaterialBack = new THREE.MeshBasicMaterial({ color: 0x3a3a3f, transparent: true, opacity: 0.65, side: THREE.DoubleSide });
  const seamMeshBack = new THREE.Mesh(seamGeoBack, seamMaterialBack);
  seamGroup.add(seamMeshBack);

  seamGroup.visible = state.showEdges;
  wallGroup.add(seamGroup);

  // GOB: transparente Schutzschicht vor den LEDs, nur als leichter Glanz sichtbar
  if (state.gob) {
    const coat = new THREE.Group();
    const gloss = new THREE.Mesh(frontGeo.clone(), new THREE.MeshPhongMaterial({
      color: 0xffffff, transparent: true, opacity: 0.05, shininess: 90, specular: 0x666666, depthWrite: false
    }));
    gloss.position.z += 0.006;
    coat.add(gloss);
    // sichtbare Kante der Harzschicht
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xdfe8ee, transparent: true, opacity: 0.25 });
    const ew = 0.012;
    [[totalWidth + ew * 2, ew, 0, totalHeight / 2 + ew / 2], [totalWidth + ew * 2, ew, 0, -totalHeight / 2 - ew / 2],
     [ew, totalHeight, totalWidth / 2 + ew / 2, 0], [ew, totalHeight, -totalWidth / 2 - ew / 2, 0]].forEach(([w, h, x, y]) => {
      const e = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), edgeMat);
      e.position.set(x, y, 0.004);
      coat.add(e);
    });
    wallGroup.add(coat);
  }

  buildBackside(L, thickness);
  // Festinstallation: Ansicht „Gestell“ blendet die Module aus

  return { totalWidth, totalHeight, gridPoints, thickness };
}

/* ------------------------------ RÜCKSEITE --------------------------------- */
// Alles als InstancedMesh, damit auch 30 × 30 m flüssig bleiben.
const backLeds = { group: null, sets: [] };
const _m4 = new THREE.Matrix4();
const _ledColor = new THREE.Color();

function makeCableGeometry(len, sag) {
  // durchhängendes Kabel von (0,0,0) bis (len,0,0)
  const pts = [];
  for (let i = 0; i <= 12; i++) {
    const u = i / 12;
    pts.push(new THREE.Vector3(u * len, -sag * 4 * u * (1 - u), -0.012 * Math.sin(Math.PI * u)));
  }
  return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.007, 5, false);
}

function buildBackside(L, thickness) {
  const group = new THREE.Group();
  backLeds.sets = [];
  if (IS_FEST) { backLeds.group = null; return; } // Rückseite liegt an der Hallenwand
  const y0 = -L.totalHeight / 2;
  if (L.bigRows) buildBacksideBand(group, L.totalWidth, L.cols, L.bigRows, 1, y0, thickness);
  if (L.smallRows) buildBacksideBand(group, L.totalWidth, L.cols, L.smallRows, 0.5, y0 + L.bigRows, thickness);
  backLeds.group = group;
  wallGroup.add(group);
}

function buildBacksideBand(group, totalWidth, cols, rows, panelH, yStart, thickness) {
  // Nachgebaut nach der Panel-Rückseite: schwarzes Gehäuse mit Querstreben,
  // senkrechter Mittelsteg (Netzteil + Empfangskarte) mit Status-LEDs,
  // Strom (rote Stecker) oben, Daten (orange Stecker) unten, Griffe an den Seiten.
  const panelW = 0.5, n = cols * rows;
  const backZ = -thickness;
  const centers = [];
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      centers.push([-totalWidth / 2 + (i + 0.5) * panelW, yStart + (j + 0.5) * panelH]);
    }
  }
  function instanced(geo, mat, count, place) {
    const mesh = new THREE.InstancedMesh(geo, mat, Math.max(count, 1));
    let k = 0;
    place((x, y, z, rz = 0) => {
      _m4.makeRotationZ(rz);
      _m4.setPosition(x, y, z);
      mesh.setMatrixAt(k++, _m4);
    });
    mesh.count = k;
    group.add(mesh);
    return mesh;
  }
  const mat = (color, rough = 0.6, metal = 0.3) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
  const each = (fn) => (put) => centers.forEach(([x, y]) => fn(put, x, y));

  const sw = Math.min(0.11, panelW * 0.22);   // Breite Mittelsteg
  const yP = panelH * 0.14, yD = -panelH * 0.14; // Höhe Strom- / Datenanschluss
  const plugX = sw / 2 + 0.022;

  // Gehäuse und Querstreben
  instanced(new THREE.BoxGeometry(panelW * 0.95, panelH * 0.95, 0.012), mat(0x17181b, 0.8), n,
    each((put, x, y) => put(x, y, backZ - 0.006)));
  const bars = panelH >= 1 ? [-0.36, -0.12, 0.12, 0.36] : [-0.28, 0.28];
  instanced(new THREE.BoxGeometry(panelW * 0.9, 0.028, 0.016), mat(0x232428, 0.55, 0.4), n * bars.length,
    each((put, x, y) => bars.forEach((f) => put(x, y + f * panelH, backZ - 0.018))));
  // Mittelsteg mit Rillen
  instanced(new THREE.BoxGeometry(sw, panelH * 0.86, 0.04), mat(0x111214, 0.6), n,
    each((put, x, y) => put(x, y, backZ - 0.03)));
  const grooves = [-0.018, -0.006, 0.006, 0.018];
  instanced(new THREE.BoxGeometry(0.005, panelH * 0.22, 0.004), mat(0x0b0b0d, 0.8, 0.1), n * grooves.length * 2,
    each((put, x, y) => grooves.forEach((g) => { put(x + g, y + panelH * 0.27, backZ - 0.051); put(x + g, y - panelH * 0.27, backZ - 0.051); })));
  // Griffe links und rechts
  instanced(new THREE.BoxGeometry(0.022, panelH * 0.24, 0.035), mat(0x141518, 0.5, 0.3), n * 2,
    each((put, x, y) => { put(x - panelW * 0.4, y, backZ - 0.03); put(x + panelW * 0.4, y, backZ - 0.03); }));
  // Buchsen (blau = Strom, silber = Daten) und Stecker (rot / orange)
  const sockets = (yy) => each((put, x, y) => { put(x - sw / 2 - 0.006, y + yy, backZ - 0.03); put(x + sw / 2 + 0.006, y + yy, backZ - 0.03); });
  instanced(new THREE.BoxGeometry(0.014, 0.034, 0.03), mat(0x1e5fd9, 0.5), n * 2, sockets(yP));
  instanced(new THREE.BoxGeometry(0.014, 0.028, 0.026), mat(0xb8bcc4, 0.35, 0.8), n * 2, sockets(yD));
  const plugs = (yy) => each((put, x, y) => { put(x - plugX + 0.006, y + yy, backZ - 0.03); put(x + plugX - 0.006, y + yy, backZ - 0.03); });
  instanced(new THREE.BoxGeometry(0.03, 0.026, 0.026), mat(0xe0321e, 0.45), n * 2, plugs(yP));
  instanced(new THREE.BoxGeometry(0.028, 0.02, 0.022), mat(0xf08a1e, 0.45), n * 2, plugs(yD));

  // Kabel (schwarz) zum Nachbarpanel: Strom in jeder Reihe, Daten als Schlange
  const cableMat = mat(0x0e0e10, 0.55, 0.1);
  const span = panelW - 2 * plugX;
  const hP = makeCableGeometry(span, Math.min(0.14, panelH * 0.14)), hD = makeCableGeometry(span, Math.min(0.11, panelH * 0.11));
  const horiz = (yy) => (put) => {
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols - 1; i++) {
      const [x, y] = centers[j * cols + i];
      put(x + plugX, y + yy, backZ - 0.032);
    }
  };
  instanced(hP, cableMat, rows * (cols - 1), horiz(yP));
  instanced(hD, cableMat, rows * (cols - 1), horiz(yD));
  // senkrecht zwischen den Reihen: Daten abwechselnd am rechten/linken Rand, Strom links
  const vGeo = makeCableGeometry(panelH, 0.06);
  instanced(vGeo, cableMat, rows, (put) => {
    for (let j = 0; j < rows - 1; j++) {
      const right = j % 2 === 0;
      const [x, y] = centers[j * cols + (right ? cols - 1 : 0)];
      put(x + (right ? plugX : -plugX), y + yD, backZ - 0.032, Math.PI / 2);
    }
  });
  instanced(vGeo, cableMat, rows, (put) => {
    for (let j = 0; j < rows - 1; j++) {
      const [x, y] = centers[j * cols];
      put(x - plugX, y + yP, backZ - 0.032, Math.PI / 2);
    }
  });

  // Status-LEDs mittig auf dem Steg: grün = Betrieb, orange = Datensignal
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const ledMesh = instanced(new THREE.SphereGeometry(0.0065, 8, 6), ledMat, n * 2,
    each((put, x, y) => { put(x + 0.009, y - panelH * 0.02, backZ - 0.051); put(x - 0.009, y - panelH * 0.02, backZ - 0.051); }));
  const phases = Array.from({ length: n * 2 }, () => Math.random() * 10);
  const kinds = Array.from({ length: n * 2 }, (_, k) => k % 2);
  for (let k = 0; k < n * 2; k++) ledMesh.setColorAt(k, _ledColor.set(0x00ff66));
  backLeds.sets.push({ mesh: ledMesh, phases, kinds });
}

function updateBackLeds(t) {
  // Rückseite nur zeichnen, wenn man sie auch sieht
  if (backLeds.group) backLeds.group.visible = camera.position.z < 0.3;
  // nur aktualisieren, wenn man auf die Rückseite schaut
  if (camera.position.z > wallGroup.position.z) return;
  backLeds.sets.forEach(({ mesh: m, phases, kinds }) => {
  if (!m.instanceColor) return;
  for (let k = 0; k < m.count; k++) {
    const ph = phases[k];
    if (kinds[k] === 0) {
      const on = Math.sin(t * 2.2 + ph) > -0.3;
      _ledColor.setRGB(0, on ? 1 : 0.08, on ? 0.4 : 0.03);
    } else {
      const on = Math.sin(t * 17 + ph * 3) * Math.sin(t * 5.3 + ph) > 0.1;
      _ledColor.setRGB(on ? 1 : 0.1, on ? 0.55 : 0.05, 0);
    }
    m.setColorAt(k, _ledColor);
  }
  m.instanceColor.needsUpdate = true;
  });
}

/* ------------------------------ SUPPORT RIGS ------------------------------ */

function buildSupport(dims) {
  supportGroup.clear();
  const { totalWidth, totalHeight } = dims;
  const metalMat = new THREE.MeshStandardMaterial({ color: 0x3a3a3f, roughness: 0.4, metalness: 0.8 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x222226, roughness: 0.5, metalness: 0.6 });

  if (state.mount === 'truss') {
    const wallBottomY = 1.6; // lifted off the ground
    wallGroup.position.y = wallBottomY + totalHeight / 2;
    // 4-Punkt-Traverse (Box-Truss, ca. 29 × 29 cm): vier Gurtrohre, die Diagonalen
    // laufen auf allen vier Seiten im Zickzack und treffen sich genau in den Gurtrohren.
    const trussHalf = 0.145;
    const trussY = wallBottomY + totalHeight + 0.08 + 0.2 + trussHalf; // Hanging Bar (8 cm) + ca. 20 cm bis zur Traverse
    const trussLen = totalWidth + 0.8;
    const trussGroup = new THREE.Group();
    const chordR = 0.024, braceR = 0.009;
    const h = trussHalf;
    const corners = [[h, h], [h, -h], [-h, -h], [-h, h]]; // [y, z]
    corners.forEach(([y, z]) => {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(chordR, chordR, trussLen, 12), metalMat);
      tube.rotation.z = Math.PI / 2;
      tube.position.set(0, y, z);
      trussGroup.add(tube);
    });
    // Stab zwischen zwei Punkten (Zylinder entlang der Verbindungslinie)
    const yAxis = new THREE.Vector3(0, 1, 0);
    const strut = (geo, a, b) => {
      const m = new THREE.Mesh(geo, metalMat);
      const dir = new THREE.Vector3().subVectors(b, a);
      m.position.copy(a).addScaledVector(dir, 0.5);
      m.quaternion.setFromUnitVectors(yAxis, dir.normalize());
      trussGroup.add(m);
    };
    const segs = Math.max(2, Math.round(trussLen / 0.5));
    const step = trussLen / segs;
    const diagGeo = new THREE.CylinderGeometry(braceR, braceR, Math.hypot(step, 2 * h), 6);
    const endGeo = new THREE.CylinderGeometry(braceR * 1.3, braceR * 1.3, 2 * h, 6);
    // jede Seite der Box = zwei benachbarte Gurtrohre
    for (let f = 0; f < 4; f++) {
      const [y1, z1] = corners[f];
      const [y2, z2] = corners[(f + 1) % 4];
      for (let i = 0; i < segs; i++) {
        const xa = -trussLen / 2 + i * step, xb = xa + step;
        const flip = (i + f) % 2 === 0;
        strut(diagGeo,
          new THREE.Vector3(xa, flip ? y1 : y2, flip ? z1 : z2),
          new THREE.Vector3(xb, flip ? y2 : y1, flip ? z2 : z1));
      }
      // Abschlussrahmen an beiden Enden
      [-trussLen / 2, trussLen / 2].forEach((x) =>
        strut(endGeo, new THREE.Vector3(x, y1, z1), new THREE.Vector3(x, y2, z2)));
    }
    trussGroup.position.y = trussY;
    supportGroup.add(trussGroup);
    const trussBottom = trussY - h;

    // Hanging Bars (schwarzes U-Profil, direkt auf den Panels, je 0,5 m = eine pro Panel)
    // mit Ringschraube + Schäkel, daran eine schwarze Rundschlinge um die Traverse.
    const wallTop = wallBottomY + totalHeight;
    const barH = 0.08, barD = 0.09;
    const barMat = new THREE.MeshStandardMaterial({ color: 0x111113, roughness: 0.55, metalness: 0.4 });
    const steelMat = new THREE.MeshStandardMaterial({ color: 0xb8bcc2, roughness: 0.3, metalness: 0.9 });
    const slingMat = new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.95 });
    const bars = [];
    for (let x = -totalWidth / 2; x < totalWidth / 2 - 0.01; x += 0.5) bars.push([x, Math.min(0.5, totalWidth / 2 - x)]);
    bars.forEach(([x0, len]) => {
      const cx = x0 + len / 2;
      const g = new THREE.Group();
      g.position.set(cx, wallTop, 0);
      // U-Profil: Boden + zwei Seitenwangen + Stirnseiten
      const L = len - 0.02;
      const part = (w, h, d, x, y, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), barMat);
        m.position.set(x, y, z); g.add(m);
      };
      part(L, 0.006, barD, 0, 0.003, 0);
      [-1, 1].forEach((sz) => part(L, barH, 0.006, 0, barH / 2, sz * (barD / 2 - 0.003)));
      [-1, 1].forEach((sx) => part(0.006, barH, barD, sx * (L / 2 - 0.003), barH / 2, 0));
      // Mittelblock mit Ringschraube
      part(0.14, barH, barD - 0.012, 0, barH / 2, 0);
      const eye = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.007, 8, 18), steelMat);
      eye.position.set(0, barH + 0.03, 0); g.add(eye);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.012, 8), steelMat);
      stem.position.set(0, barH + 0.006, 0); g.add(stem);
      // Schäkel quer durch das Auge
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.005, 8, 16, Math.PI), steelMat);
      shackle.rotation.y = Math.PI / 2;
      shackle.position.set(0, barH + 0.055, 0); g.add(shackle);
      const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.05, 6), steelMat);
      pin.rotation.x = Math.PI / 2;
      pin.position.set(0, barH + 0.055, 0); g.add(pin);
      // Rundschlinge: vom Schäkel hoch, einmal um die Traverse herum
      const sy = barH + 0.075, hb = trussBottom - wallTop, ht = trussY + h - wallTop, zr = h + 0.03;
      const pts = [
        [0, sy, 0], [0, hb - 0.02, zr], [0, hb + h, zr + 0.01], [0, ht + 0.025, zr - 0.02],
        [0, ht + 0.03, 0], [0, ht + 0.025, -zr + 0.02], [0, hb + h, -zr - 0.01], [0, hb - 0.02, -zr]
      ].map(([a, b, c]) => new THREE.Vector3(a, b, c));
      const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.3);
      const sling = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.011, 6, true), slingMat);
      sling.scale.x = 2.2; // flache Schlinge, ca. 5 cm breit
      g.add(sling);
      supportGroup.add(g);
    });
  }

  if (state.mount === 'wall') {
    const wallBottomY = 1.0;
    wallGroup.position.y = wallBottomY + totalHeight / 2;
    const wallZ = -0.24; // Gebäudewand direkt hinter der LED-Wand (ca. 15 cm Abstand)

    // Gebäudefassade vom Boden bis über die LED-Wand
    const buildingH = Math.max(wallBottomY + totalHeight + 1.6, 4.5);
    const buildingW = totalWidth + 8;
    const facadeMat = new THREE.MeshStandardMaterial({ map: makeFacadeTexture(buildingW, buildingH, totalWidth), roughness: 0.92 });
    const sideMat = new THREE.MeshStandardMaterial({ color: 0xb9b3aa, roughness: 0.95 });
    const building = new THREE.Group();
    building.name = 'building';
    // nur die Vorderseite trägt die Fassade, die übrigen Seiten bleiben schlicht
    const body = new THREE.Mesh(new THREE.BoxGeometry(buildingW, buildingH, 0.3),
      [sideMat, sideMat, sideMat, sideMat, facadeMat, sideMat]);
    body.position.set(0, buildingH / 2, wallZ - 0.15);
    building.add(body);
    // Sockel und Gesims als echte Vorsprünge
    const trimMat = new THREE.MeshStandardMaterial({ color: 0x3b3b3e, roughness: 0.7 });
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(buildingW, 0.45, 0.08), trimMat);
    plinth.position.set(0, 0.225, wallZ + 0.04);
    building.add(plinth);
    const cornice = new THREE.Mesh(new THREE.BoxGeometry(buildingW + 0.2, 0.22, 0.2), trimMat);
    cornice.position.set(0, buildingH - 0.11, wallZ + 0.1);
    building.add(cornice);
    supportGroup.add(building);

    // Zwei waagerechte Montageschienen über die ganze Breite, mit Wandhaltern
    const railMat = new THREE.MeshStandardMaterial({ color: 0x9a9aa2, roughness: 0.35, metalness: 0.85 });
    const railZ = -0.14;
    [0.22, 0.78].forEach((f) => {
      const y = wallBottomY + totalHeight * f;
      const rail = new THREE.Mesh(new THREE.BoxGeometry(totalWidth - 0.1, 0.06, 0.04), railMat);
      rail.position.set(0, y, railZ);
      supportGroup.add(rail);
      const holders = Math.max(2, Math.round(totalWidth) + 1);
      for (let i = 0; i < holders; i++) {
        const x = -totalWidth / 2 + 0.15 + (i / (holders - 1)) * (totalWidth - 0.3);
        const armLen = railZ - wallZ;
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.08, armLen), darkMat);
        arm.position.set(x, y, wallZ + armLen / 2);
        supportGroup.add(arm);
        const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.16, 0.012), railMat);
        plate.position.set(x, y, wallZ + 0.006);
        supportGroup.add(plate);
      }
    });
  }

  if (state.mount === 'fixed') {
    wallGroup.position.y = FEST_WALL_BOTTOM(totalHeight) + totalHeight / 2;
    if (state.bracket) buildWallBracket(totalWidth, totalHeight, wallGroup.position.y);
  }

  if (state.mount === 'floor') {
    // Ground Beam (20 cm) als Schutz unter der ersten Panelreihe
    const beamH = 0.2;
    wallGroup.position.y = beamH + totalHeight / 2;
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.55, metalness: 0.5 });
    const backZ = -0.09; // Rückseite der Panels

    const beam = new THREE.Group();
    // bündig mit den Panels: gleiche Breite und Tiefe (Vorderkante bis Rückseite)
    const beamBody = new THREE.Mesh(new THREE.BoxGeometry(totalWidth, beamH - 0.04, -backZ), steelMat);
    beamBody.position.set(0, 0.04 + (beamH - 0.04) / 2, backZ / 2);
    beam.add(beamBody);
    // Füße mit Gummipuffern alle 50 cm
    const padMat = new THREE.MeshStandardMaterial({ color: 0x0c0c0d, roughness: 0.9 });
    const pads = Math.max(2, Math.round(totalWidth / 0.5) + 1);
    for (let i = 0; i < pads; i++) {
      const x = -totalWidth / 2 + 0.08 + (i / (pads - 1)) * (totalWidth - 0.16);
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.04, 14), padMat);
      pad.position.set(x, 0.02, backZ / 2);
      beam.add(pad);
    }
    supportGroup.add(beam);

    // Stacking Structures: Stahlrahmen 50 cm tief hinter der Wand, alle 1 m.
    // Erster Rahmen 1,20 m (Ground Beam + erste Panelreihe), darüber je 1 m.
    const segments = [];
    const topY = beamH + totalHeight;
    let y0 = 0;
    while (y0 < topY - 0.05) {
      const h = Math.min(y0 === 0 ? 1.2 : 1.0, topY - y0);
      segments.push([y0, h]);
      y0 += h;
    }
    const tube = 0.04, depth = 0.5;
    // Rahmen sitzen bündig auf den Panel-Fugen (Raster 0,5 m), etwa einer pro Meter, symmetrisch
    const frameCount = Math.max(2, Math.round(totalWidth));
    const seamCount = Math.round(totalWidth / 0.5) - 1;
    const seams = new Set();
    for (let i = 0; i < frameCount; i++) {
      const target = (i + 0.5) * (totalWidth / frameCount);
      seams.add(Math.min(seamCount, Math.max(1, Math.round(target / 0.5))));
    }
    (seamCount < 1 ? [0] : [...seams].map((j) => -totalWidth / 2 + j * 0.5)).forEach((x) => {
      segments.forEach(([sy, h]) => {
        const f = buildStackingFrame(h, depth, tube, steelMat);
        f.position.set(x, sy, backZ);
        supportGroup.add(f);
      });
    });
  }
}

// Stacking Structure wie im Foto: Rechteck aus Vierkantrohr mit Mittelstrebe und
// Eckstreben an der Wandseite. Lokal: y von 0 bis h, z von 0 (Wand) bis -depth.
function buildStackingFrame(h, depth, tube, mat) {
  const g = new THREE.Group();
  const bar = (len, x, y, z, rotX = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(tube, tube, len), mat);
    m.position.set(x, y, z);
    m.rotation.x = rotX;
    g.add(m);
  };
  const post = (y0, y1, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(tube, y1 - y0, tube), mat);
    m.position.set(0, (y0 + y1) / 2, z);
    g.add(m);
  };
  const zw = -tube / 2, zr = -depth + tube / 2;
  post(0, h, zw);                       // Wandseite
  post(0, h, zr);                       // Rückseite
  [tube / 2, h - tube / 2, h / 2].forEach((y) => bar(depth, 0, y, -depth / 2)); // oben, unten, Mitte
  // Eckstreben an der Wandseite (oben und unten), 45°
  const c = Math.min(0.14, h * 0.15);
  const diag = Math.hypot(c, c);
  bar(diag, 0, h - tube - c / 2, -tube - c / 2, Math.PI / 4);
  bar(diag, 0, tube + c / 2, -tube - c / 2, -Math.PI / 4);
  // Verbindungslasche zur Panel-Rückseite
  const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.1, 0.01), mat);
  plate.position.set(0, h - 0.08, 0.004);
  g.add(plate);
  return g;
}

// Fassadentextur: Betonplatten mit Fugen, Sockel, Gesims (ohne Fenster)
function makeFacadeTexture(bw, bh, ledW) {
  const ppm = Math.min(64, 2048 / Math.max(bw, bh));
  const c = document.createElement('canvas');
  c.width = Math.round(bw * ppm); c.height = Math.round(bh * ppm);
  const ctx = c.getContext('2d');
  const outdoor = state.location === 'outdoor';
  const X = (m) => (m + bw / 2) * ppm, Y = (m) => c.height - m * ppm;
  ctx.fillStyle = outdoor ? '#d8d3cb' : '#c9c3ba';
  ctx.fillRect(0, 0, c.width, c.height);
  // Plattenraster 2,5 × 1,25 m mit leichter Tonvariation
  const pw = 2.5, ph = 1.25;
  let seed = 7;
  const rnd = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  for (let px = -bw / 2 - (bw / 2 % pw); px < bw / 2; px += pw) {
    for (let py = 0.45; py < bh; py += ph) {
      const v = Math.round((rnd() - 0.5) * 14);
      ctx.fillStyle = `rgba(${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${v > 0 ? 255 : 0},${Math.abs(v) / 255})`;
      ctx.fillRect(X(px), Y(py + ph), pw * ppm, ph * ppm);
      // Ankerlöcher wie bei Sichtbeton
      ctx.fillStyle = 'rgba(0,0,0,0.18)';
      [[0.3, 0.3], [pw - 0.3, 0.3], [0.3, ph - 0.3], [pw - 0.3, ph - 0.3]].forEach(([ax, ay]) => {
        ctx.beginPath(); ctx.arc(X(px + ax), Y(py + ay), Math.max(1.2, 0.025 * ppm), 0, Math.PI * 2); ctx.fill();
      });
    }
  }
  ctx.strokeStyle = 'rgba(60,55,50,0.45)';
  ctx.lineWidth = Math.max(1, 0.015 * ppm);
  for (let px = -bw / 2 - (bw / 2 % pw); px < bw / 2; px += pw) { ctx.beginPath(); ctx.moveTo(X(px), 0); ctx.lineTo(X(px), c.height); ctx.stroke(); }
  for (let py = 0.45; py < bh; py += ph) { ctx.beginPath(); ctx.moveTo(0, Y(py)); ctx.lineTo(c.width, Y(py)); ctx.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = maxAnisotropy;
  return t;
}

/* --------------------------- VIEWING DISTANCE / PERSON --------------------- */

const distanceGroup = new THREE.Group();
scene.add(distanceGroup);

function makeLabelSprite(text) {
  // In 4-facher Auflösung zeichnen, damit die Schrift auch nah dran und auf
  // hochauflösenden Bildschirmen scharf bleibt.
  const S = 4;
  const cnv = document.createElement('canvas');
  cnv.width = 256 * S; cnv.height = 96 * S;
  const ctx = cnv.getContext('2d');
  ctx.scale(S, S);
  ctx.fillStyle = 'rgba(10,10,11,0.85)';
  roundRect(ctx, 4, 20, 248, 56, 14);
  ctx.fill();
  ctx.strokeStyle = '#e7007f';
  ctx.lineWidth = 2.5;
  roundRect(ctx, 4, 20, 248, 56, 14);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px "Inter", "Helvetica Neue", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 128, 49);
  const tex = new THREE.CanvasTexture(cnv);
  tex.encoding = THREE.sRGBEncoding;
  tex.anisotropy = maxAnisotropy;
  // fog: false – sonst verblasst das Label im Nebel und wirkt verwaschen
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, fog: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.4, 0.52, 1);
  sprite.renderOrder = 10;
  return sprite;
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function buildDummyFigure() {
  // Weiße 3D-Figur (ca. 1,78 m) mit pinken Akzenten: Cap, Uhr und Sneaker.
  const g = new THREE.Group();
  const mat = (color, rough = 0.5) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: 0 });
  const body = mat(0xf2f2f4, 0.45);
  const pink = mat(0xe7007f, 0.4);
  const sole = mat(0xffffff, 0.6);
  const mesh = (geo, m) => new THREE.Mesh(geo, m);

  // Gegliedertes Körperteil: Zylinder mit abgerundeten Enden
  function limb(len, rTop, rBottom, m) {
    const lg = new THREE.Group();
    const c = mesh(new THREE.CylinderGeometry(rTop, rBottom, len, 16), m);
    c.position.y = -len / 2;
    lg.add(c);
    lg.add(mesh(new THREE.SphereGeometry(rTop, 16, 12), m));
    const bottom = mesh(new THREE.SphereGeometry(rBottom, 16, 12), m);
    bottom.position.y = -len;
    lg.add(bottom);
    return lg;
  }

  // --- Beine & pinke Sneaker ---
  const hipY = 0.93;
  [-1, 1].forEach((side) => {
    const thigh = limb(0.43, 0.088, 0.066, body);
    thigh.position.set(side * 0.095, hipY, 0);
    g.add(thigh);
    const shin = limb(0.40, 0.064, 0.052, body);
    shin.position.set(side * 0.095, hipY - 0.43, 0);
    g.add(shin);
    const foot = mesh(new THREE.BoxGeometry(0.10, 0.065, 0.24), pink);
    foot.position.set(side * 0.095, 0.055, 0.05);
    g.add(foot);
    const toe = mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.065, 16), pink);
    toe.position.set(side * 0.095, 0.055, 0.17);
    g.add(toe);
    const soleMesh = mesh(new THREE.BoxGeometry(0.112, 0.026, 0.31), sole);
    soleMesh.position.set(side * 0.095, 0.013, 0.07);
    g.add(soleMesh);
  });

  // Becken und Oberkörper (glatt, ohne Kleidung, wie eine 3D-Figur)
  const pelvis = mesh(new THREE.CylinderGeometry(0.165, 0.15, 0.16, 20), body);
  pelvis.scale.z = 0.65;
  pelvis.position.y = hipY + 0.03;
  g.add(pelvis);
  const profile = [
    [0.150, 0.00], [0.148, 0.08], [0.160, 0.22], [0.182, 0.36],
    [0.190, 0.44], [0.170, 0.50], [0.110, 0.54], [0.055, 0.56], [0.0, 0.56]
  ].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = mesh(new THREE.LatheGeometry(profile, 28), body);
  torso.scale.z = 0.62;
  torso.position.y = hipY + 0.06;
  g.add(torso);
  const shoulderY = hipY + 0.06 + 0.46;

  // Hals und großer runder Kopf ohne Gesicht
  const neck = mesh(new THREE.CylinderGeometry(0.05, 0.055, 0.09, 14), body);
  neck.position.y = shoulderY + 0.09;
  g.add(neck);
  const headY = shoulderY + 0.25;
  const head = mesh(new THREE.SphereGeometry(0.125, 28, 22), body);
  head.position.y = headY;
  g.add(head);

  // Pinke Cap: Kuppel plus Schirm nach vorne
  const capDome = mesh(new THREE.SphereGeometry(0.131, 28, 14, 0, Math.PI * 2, 0, Math.PI * 0.42), pink);
  capDome.position.set(0, headY + 0.012, 0);
  g.add(capDome);
  const brim = mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.012, 24, 1, false, -Math.PI / 2, Math.PI), pink);
  brim.scale.set(0.95, 1, 0.95);
  brim.position.set(0, headY + 0.05, 0.075);
  brim.rotation.x = 0.15;
  g.add(brim);
  const button = mesh(new THREE.SphereGeometry(0.014, 10, 8), pink);
  button.position.set(0, headY + 0.135, 0);
  g.add(button);

  // --- Arme, links mit pinker Uhr ---
  [-1, 1].forEach((side) => {
    const arm = new THREE.Group();
    arm.add(limb(0.29, 0.06, 0.048, body));
    const foreGroup = new THREE.Group();
    foreGroup.position.y = -0.29;
    foreGroup.rotation.x = -0.18; // Ellbogen leicht gebeugt
    foreGroup.add(limb(0.26, 0.047, 0.038, body));
    const hand = mesh(new THREE.SphereGeometry(0.048, 14, 12), body);
    hand.scale.set(0.65, 1.4, 1);
    hand.position.y = -0.33;
    foreGroup.add(hand);
    if (side === -1) {
      const band = mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.03, 18), pink);
      band.position.y = -0.235;
      foreGroup.add(band);
      const face = mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.014, 18), pink);
      face.rotation.z = Math.PI / 2;
      face.position.set(-0.044, -0.235, 0);
      foreGroup.add(face);
    }
    arm.add(foreGroup);
    arm.position.set(side * 0.205, shoulderY - 0.02, 0);
    arm.rotation.z = side * 0.09;
    g.add(arm);
  });

  return g;
}

function viewingDistanceForPitch(pitchMm) {
  // Vom Kunden vorgegebene Richtwerte für den empfohlenen Mindestabstand.
  // 1,5 / 2 / 3,9 / 4,8 sind daraus abgeleitet (ca. 1,2–1,3 m pro mm Pitch).
  const table = { 1.25: 1.5, 1.5: 2, 1.53: 2, 1.86: 2.3, 1.9: 2.3, 2: 2.5, 2.5: 3, 3.076: 4, 4: 5, 5: 6, 6: 7, 8: 10, 10: 12, 2.6: 3, 2.9: 3.5, 3.9: 5, 4.8: 6 };
  return table[pitchMm] ?? pitchMm;
}

function buildDistanceIndicator(dims) {
  // Alte Label-Texturen freigeben, sonst sammelt sich beim Schieben des Reglers Grafikspeicher an
  distanceGroup.traverse(o => {
    if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    if (o.geometry) o.geometry.dispose();
  });
  distanceGroup.clear();
  const wallFrontZ = 0; // Vorderseite der Wand liegt näherungsweise bei z=0 (siehe curvedPoint)
  const dist = state.personDist;

  // Boden-Linie mit Endmarkierungen (seitlich versetzt, damit sie den Dummy nicht verdeckt)
  const lineX = -1.1;
  const lineMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 });
  const lineGeo = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(lineX, 0.015, wallFrontZ),
    new THREE.Vector3(lineX, 0.015, wallFrontZ + dist)
  ]);
  distanceGroup.add(new THREE.Line(lineGeo, lineMat));

  [wallFrontZ, wallFrontZ + dist].forEach((z) => {
    const tickGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(lineX - 0.12, 0.015, z), new THREE.Vector3(lineX + 0.12, 0.015, z)
    ]);
    distanceGroup.add(new THREE.Line(tickGeo, lineMat));
  });

  // Distanz-Label über der Linienmitte
  const label = makeLabelSprite(`${fmtM(dist)}m`);
  label.position.set(lineX, 0.55, wallFrontZ + dist / 2);
  distanceGroup.add(label);

  // Figur vor der Wand im eingestellten Abstand, mit Blick zur Wand
  const person = buildDummyFigure();
  person.position.set(0.9, 0, wallFrontZ + dist);
  person.rotation.y = Math.PI;
  person.visible = state.showDummy;
  distanceGroup.add(person);
  [...distanceGroup.children].forEach((c) => { if (c !== person) c.visible = state.showDummy; });

  return dist;
}



/* ------------------------------- CONTROLLER -------------------------------- */
// Ladekapazität laut NovaStar-Produktliste 2026 (8 Bit, 60 Hz), TB40 laut Datenblatt.
// [Name, max. Pixel, max. Breite, max. Höhe]
const CONTROLLERS = {
  cable: [
    ['Novastar VX400 Pro', 2600000], ['Novastar VX600 Pro', 3900000],
    ['Novastar VX1000 Pro', 6500000], ['Novastar VX2000 Pro', 13000000]
  ],
  wireless: [
    ['Novastar TB20 Plus', 650000], ['Novastar TB40', 1300000, 4096, 4096], ['Novastar TB60', 2300000],
    ['Novastar TU15 Pro', 2600000, 4096, 1920], ['Novastar TU20 Pro', 2880000, 4096, 1920]
  ]
};
const CTRL_FEATURES = {
  wireless: [
    ['Kabellose Steuerung und Konfiguration über WLAN', 'Wireless control and setup via Wi-Fi'],
    ['Eigenständige Wiedergabe gespeicherter Medieninhalte', 'Plays stored media content on its own']
  ],
  cable: [
    ['Live-Signal per HDMI vom Laptop, Kamera oder Mischpult', 'Live signal via HDMI from laptop, camera or mixer'],
    ['Bild in Echtzeit, ohne Verzögerung', 'Real-time picture, no delay']
  ]
};
// Kleinster Controller der gewählten Art, der die Wand schafft (null = mehrere Controller nötig)
function pickController() {
  const L = getLayout();
  const w = Math.round((L.totalWidth * 1000) / state.pitch), h = Math.round((L.totalHeight * 1000) / state.pitch);
  const hit = CONTROLLERS[state.controller].find(([, px, mw, mh]) => w * h <= px && (!mw || w <= mw) && (!mh || h <= mh));
  return hit ? hit[0] : null;
}
const controllerTypeLabel = () => (state.controller === 'cable' ? tr('Kabel', 'Wired') : 'Wireless');
function updateControllerUI() {
  const seg = document.getElementById('segController');
  if (!seg) return;
  setActive(seg, state.controller);
  document.getElementById('ctrlFeatures').innerHTML = CTRL_FEATURES[state.controller].map(([de, en]) => `<li>${tr(de, en)}</li>`).join('');
}

function updateHUD(dims) {
  const L = getLayout();
  const pitchMm = state.pitch;
  const resX = Math.round((dims.totalWidth * 1000) / pitchMm);
  const resY = Math.round((dims.totalHeight * 1000) / pitchMm);
  const totalWeight = Math.round(L.weight);

  const fmtSize = IS_FEST ? (v) => v.toFixed(2).replace('.', DEC) : fmtM;
  document.getElementById('hudSize').textContent = `${fmtSize(dims.totalWidth)}m × ${fmtSize(dims.totalHeight)}m`;
  // im Infokasten ohne Einheiten (mm/m), damit er bei jeder Wandgröße gleich breit bleibt
  document.getElementById('hudPanels').textContent = `${L.total} (${panelMixText(L).replace(/mm/g, '').replace(/(\d)m\b/g, '$1')})`;
  document.getElementById('hudPitch').textContent = `P${pitchMm}`;
  document.getElementById('hudRes').textContent = `${resX} × ${resY} px`;
  document.getElementById('hudWeight').textContent = `${totalWeight} kg`;
  document.getElementById('hudSummary').textContent = `${fmtSize(dims.totalWidth)}m × ${fmtSize(dims.totalHeight)}m · P${pitchMm} · ${totalWeight} kg`;
  document.getElementById('hudDistance').textContent = `${fmtM(viewingDistanceForPitch(pitchMm))}m ${tr('(Richtwert)', '(guide value)')}`;
}

/* ------------------------------ MAIN REBUILD ------------------------------- */

function rebuild() {
  if (state.ratio169) snap169();
  ensureMinArea();
  applyEnvironment();
  const dims = buildWallMeshes();
  buildSupport(dims);
  buildDistanceIndicator(dims);
  // Steht die Figur weit weg, rückt der Blickpunkt Richtung Figur, damit Wand und Figur im Bild bleiben
  const tz = state.showDummy ? Math.max(0, (state.personDist - 2) * 0.8) : 0;
  if (IS_FEST) orbit.target.set(0, Math.max(2.2, wallGroup.position.y - 0.6), tz);
  else orbit.target.set(0, dims.totalHeight / 2 + (state.mount === 'floor' ? 0.3 : 1.2), tz);
  updateHUD(dims);
  updateControllerUI();
  updateConfigPreview();
  updateSizeDisplay();
}

/* -------------------------------- RESIZE ----------------------------------- */

function resize() {
  const el = document.querySelector('.viewer');
  const w = el.clientWidth, h = el.clientHeight;
  renderer.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
// Sobald die Schrift geladen ist, Abstands-Label einmal neu zeichnen (sonst Ersatzschrift)
if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => rebuild());
window.addEventListener('orientationchange', () => setTimeout(resize, 300));

/* --------------------------------- LOOP ------------------------------------ */

let clock = new THREE.Clock();
let lastContentT = -1;
let slowFrames = 0;
// Fällt die Bildrate dauerhaft unter ca. 40 fps, Auflösung schrittweise senken (bis 1-fach).
function adaptQuality(dt) {
  if (pixelRatio <= 1 || document.hidden) return;
  slowFrames = dt > 0.025 && dt < 0.25 ? slowFrames + 1 : Math.max(0, slowFrames - 2);
  if (slowFrames > 45) {
    pixelRatio = Math.max(1, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio);
    slowFrames = 0;
  }
}
function animate() {
  requestAnimationFrame(animate);
  const dt = clock.getDelta();
  const t = clock.elapsedTime;
  updateCamera(dt);
  adaptQuality(dt);
  envAnimators.forEach((f) => f(Math.min(dt, 0.1)));
  // Der Wandinhalt muss nicht 60-mal pro Sekunde neu auf die Grafikkarte:
  // 30 Bilder pro Sekunde reichen für die Animation und halbieren den Aufwand.
  if (t - lastContentT >= 1 / 30) {
    drawContent(t);
    lastContentT = t;
  }
  updateBackLeds(t);
  if (scene.fog) {
    scene.fog.near = Math.max(fogBase.near, view.radius * 0.8);
    scene.fog.far = Math.max(fogBase.far, view.radius * 2 + 10);
  }
  // Von hinten: pinkes Streiflicht aus, neutrales Licht an, damit die Rückseite schwarz wirkt
  const front = clamp(camera.position.z / 3 + 0.5, 0, 1);
  rimLight.intensity = rimBase * front;
  backLight.intensity = 0.6 * (1 - front);
  const building = supportGroup.getObjectByName('building');
  if (building) building.visible = camera.position.z > -0.2;
  renderer.render(scene, camera);
}

/* ============================== UI WIRING ================================= */

// Ein Klick irgendwo auf den Kasten klappt ihn auf oder zu (Handy und Desktop)
document.getElementById('hud').addEventListener('click', () => {
  const hud = document.getElementById('hud');
  hud.classList.toggle('collapsed');
  document.getElementById('hudToggle').setAttribute('aria-expanded', String(!hud.classList.contains('collapsed')));
});

function setActive(container, value, attr = 'data-val') {
  container.querySelectorAll('.seg-btn').forEach(btn => {
    btn.classList.toggle('active', btn.getAttribute(attr) === value);
  });
}

// Festinstallation: Spielstand gibt es nur in der Halle, Outdoor zeigt „Werbung“ mit Urlaubsmotiv
function updateContentButtons() {
  if (!IS_FEST) return;
  const outdoor = state.location === 'outdoor';
  const btn = document.querySelector('#segContent [data-val="score"]');
  if (btn) btn.style.display = outdoor ? 'none' : '';
  if (outdoor && state.content === 'score') state.content = 'promo';
  setActive(document.getElementById('segContent'), state.content);
}

function updateGobVisibility() {
  const gobField = document.getElementById('gobField');
  const isIndoor = state.location === 'indoor';
  gobField.style.display = isIndoor ? 'block' : 'none';
  if (!isIndoor && state.gob) {
    state.gob = false;
    document.getElementById('gobToggle').checked = false;
  }
}

document.getElementById('segLocation').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  const before = getLayout();
  state.location = btn.getAttribute('data-val');
  setActive(document.getElementById('segLocation'), state.location);
  if (IS_FEST) {
    // Indoor und Outdoor: 960 + 640 kombiniert, Wandmaße möglichst beibehalten
    state.panelType = 'mix';
    const { panelW, panelH } = getPanelDims();
    state.cols = clamp(Math.round(before.totalWidth / panelW), ...LIMITS.cols);
    state.rows = clamp(Math.round(before.totalHeight / panelH), ...LIMITS.rows);
    Object.assign(orbit, state.location === 'outdoor' ? { theta: -0.35, phi: 1.48, radius: 28 } : { theta: 0.25, phi: 1.15, radius: 13 });
    updateContentButtons();
    updateSizeDisplay();
  }
  updateGobVisibility();
  syncPitchOptions();
  updateDistDisplay();
  applyEnvironment();
  rebuild();
});

// Verfügbare Pixel Pitches je Einsatzort
const PITCHES = IS_FEST ? {
  indoor: [1.25, 1.53, 1.86, 2, 2.5, 3.076, 4],  // Panels 640 × 480 mm
  outdoor: [2.5, 3.076, 4, 5, 8, 10]              // Panels 960 × 960 mm (Preisliste Nov 2026: kein P6)
} : {
  indoor: [1.9, 2.6, 2.9, 3.9],   // Preisliste Nov 2026 (Allrounder / Pro X)
  outdoor: [2.6, 2.9, 3.9, 4.8]
};
const pitchesFor = (loc) => PITCHES[loc] || PITCHES.indoor;
// Auswahlliste an den Einsatzort anpassen. Gibt es den gewählten Pitch dort nicht,
// wird der nächstliegende genommen und die Figur auf dessen Richtwert gesetzt.
function syncPitchOptions() {
  const list = pitchesFor(state.location);
  const sel = document.getElementById('pitchSelect');
  sel.innerHTML = list.map((p) => `<option value="${p}">P${p}</option>`).join('');
  if (!list.includes(state.pitch)) {
    state.pitch = list.reduce((best, p) => (Math.abs(p - state.pitch) < Math.abs(best - state.pitch) ? p : best), list[0]);
    state.personDist = viewingDistanceForPitch(state.pitch);
  }
  sel.value = String(state.pitch);
}
// Gröbster Pitch, dessen Mindestabstand zum eingestellten Abstand passt.
function recommendedPitchForDistance(d) {
  const PITCHES = pitchesFor(state.location);
  const fitting = PITCHES.filter((p) => viewingDistanceForPitch(p) <= d + 1e-9);
  return fitting.length ? fitting[fitting.length - 1] : PITCHES[0];
}
const maxDist = () => (state.location === 'outdoor' ? 30 : 20);   // Figur: Halle/Indoor 20 m, Outdoor 30 m
function updateDistDisplay() {
  const range = document.getElementById('distRange');
  range.max = maxDist();
  state.personDist = Math.min(state.personDist, maxDist());
  const lbl = range.parentElement.querySelector('.range-labels span:last-child');
  if (lbl) lbl.textContent = `${maxDist()}m`;
  range.value = state.personDist;
  document.getElementById('distVal').textContent = `${fmtM(state.personDist)}m`;
  const reco = recommendedPitchForDistance(state.personDist);
  document.getElementById('pitchRecoText').textContent = reco === state.pitch
    ? tr(`✓ P${reco} passt zu ${fmtM(state.personDist)}m Abstand`, `✓ P${reco} suits a ${fmtM(state.personDist)}m distance`)
    : tr(`Für ${fmtM(state.personDist)}m empfehlen wir P${reco}`, `For ${fmtM(state.personDist)}m we recommend P${reco}`);
  document.getElementById('pitchReco').classList.toggle('match', reco === state.pitch);
}
document.getElementById('pitchRecoBtn').addEventListener('click', () => {
  state.pitch = recommendedPitchForDistance(state.personDist);
  document.getElementById('pitchSelect').value = String(state.pitch);
  updateDistDisplay();
  rebuild();
});
document.getElementById('segContent').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  state.content = btn.getAttribute('data-val');
  setActive(document.getElementById('segContent'), state.content);
  document.getElementById('uploadLabel').classList.remove('active');
});
document.getElementById('contentFile').addEventListener('change', (e) => {
  const file = e.target.files && e.target.files[0];
  if (!file) return;
  if (content.mediaUrl) URL.revokeObjectURL(content.mediaUrl);
  if (content.media && content.media.pause) content.media.pause();
  content.mediaUrl = URL.createObjectURL(file);
  if (file.type.startsWith('video/')) {
    const v = document.createElement('video');
    v.src = content.mediaUrl; v.muted = true; v.loop = true; v.playsInline = true;
    v.play().catch(() => {});
    content.media = v;
  } else {
    const img = new Image();
    img.src = content.mediaUrl;
    content.media = img;
  }
  state.content = 'custom';
  setActive(document.getElementById('segContent'), '');
  document.getElementById('uploadLabel').classList.add('active');
  document.getElementById('uploadText').textContent = `✓ ${file.name}`;
});

document.getElementById('distRange').addEventListener('input', (e) => {
  state.personDist = parseFloat(e.target.value);
  // Kamera geht mit, damit die Figur im Bild bleibt
  orbit.radius = Math.min(Math.max(orbit.radius, state.personDist * 0.5 + 10), maxOrbitRadius());
  updateDistDisplay();
  rebuild();
});
document.getElementById('segMount')?.addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  state.mount = btn.getAttribute('data-val');
  setActive(document.getElementById('segMount'), state.mount);
  rebuild();
});

function clamp(v, min, max) { return Math.min(Math.max(v, min), max); }
function fmtM(v) { return v.toFixed(1).replace('.', DEC); }

// Maximal 30 × 30 m Wandfläche
const MAX_WALL_M = 30;
const LIMITS = {
  get cols() { return [IS_FEST ? (state.panelType === 'mix' ? 2 : 1) : 2, Math.floor(MAX_WALL_M / getPanelDims().panelW + 1e-9)]; },
  get rows() { return [IS_FEST ? 1 : 2, Math.floor(MAX_WALL_M / getPanelDims().panelH + 1e-9)]; } // in Panel-Schritten
};

// Mindestgröße der Wand (Marvin, Dez 2026): 3 m² auf allen Konfiguratoren.
// Minus-Buttons sperren darunter; eingetippte Maße und alte Links werden hochgerundet.
const MIN_AREA_M2 = 3;
function wallArea() { const L = getLayout(); return L.totalWidth * L.totalHeight; }
function belowMin() { return wallArea() < MIN_AREA_M2 - 1e-6; }
// Würde ein Schritt nach unten die Mindestgröße unterschreiten?
function minusBlocked(key) {
  if (state.ratio169) {
    const list = sizes169(), i = list.findIndex((s) => s.rows === state.rows);
    return i <= 0;
  }
  const old = state[key];
  if (old <= LIMITS[key][0]) return true;
  state[key] = old - 1;
  const blocked = belowMin();
  state[key] = old;
  return blocked;
}
// Zu kleine Wand (alte Links, eingetippte Maße) auf die Mindestgröße vergrößern: erst Breite, dann Höhe
function ensureMinArea() {
  while (belowMin() && state.cols < LIMITS.cols[1]) state.cols++;
  while (belowMin() && state.rows < LIMITS.rows[1]) state.rows++;
}
let minFlashTimer = null;
function flashMinNote() {
  clearTimeout(minFlashTimer);
  minFlashTimer = setTimeout(() => { minFlashTimer = null; updateSizeDisplay(); }, 2500);
  updateSizeDisplay();
}
function minNoteHtml() {
  const blocked = ['cols', 'rows'].filter(minusBlocked);
  ['cols', 'rows'].forEach((k) => document.getElementById(k + 'Minus').classList.toggle('at-min', blocked.includes(k)));
  if (minFlashTimer) return `<br><span class="min-note flash">${tr(`Kleiner geht's nicht, die Mindestgröße ist ${MIN_AREA_M2}m².`, `That's the minimum: ${MIN_AREA_M2}m².`)}</span>`;
  if (!blocked.length) return '';
  const text = IS_FEST ? tr(`Mindestgröße: ${MIN_AREA_M2}m²`, `Minimum size: ${MIN_AREA_M2}m²`)
    : tr(`Mindestgröße: ${MIN_AREA_M2}m² (z. B. 6 Panels à 0,5×1m)`, `Minimum size: ${MIN_AREA_M2}m² (e.g. 6 panels of 0.5×1m)`);
  return `<br><span class="min-note">${text}</span>`;
}

// 16:9-Raster: alle Wandgrößen, die im Panelraster höchstens 5 % von 16:9 abweichen,
// eine pro Höhenstufe, aufsteigend sortiert.
const RATIO_169 = 16 / 9, RATIO_TOL = 0.05;
function sizes169() {
  const { panelW, panelH } = getPanelDims();
  const [cMin, cMax] = LIMITS.cols, [rMin, rMax] = LIMITS.rows;
  const out = [];
  for (let r = rMin; r <= rMax; r++) {
    const c = Math.round((r * panelH * RATIO_169) / panelW);
    if (c < cMin || c > cMax) continue;
    if (c * panelW * r * panelH < MIN_AREA_M2 - 1e-6) continue; // unter Mindestgröße
    if (Math.abs((c * panelW) / (r * panelH) / RATIO_169 - 1) <= RATIO_TOL) out.push({ cols: c, rows: r });
  }
  return out;
}
// Auf die 16:9-Größe springen, deren Höhe (oder Breite) der aktuellen am nächsten ist
function snap169(by = 'rows') {
  const list = sizes169();
  if (!list.length) return;
  let best = list[0];
  for (const s of list) if (Math.abs(s[by] - state[by]) < Math.abs(best[by] - state[by])) best = s;
  state.cols = best.cols; state.rows = best.rows;
}
// + / − im 16:9-Modus: zur nächstgrößeren bzw. -kleineren 16:9-Größe
function step169(dir) {
  if (!state.ratio169) return false;
  snap169();
  const list = sizes169();
  const i = list.findIndex((s) => s.rows === state.rows);
  const next = list[clamp(i + dir, 0, list.length - 1)];
  if (next) { state.cols = next.cols; state.rows = next.rows; }
  return true;
}
function ratioText() {
  const L = getLayout();
  const dev = Math.abs(L.totalWidth / L.totalHeight / RATIO_169 - 1);
  return dev < 0.005 ? tr('Format: 16:9 exakt', 'Format: exactly 16:9') : tr('Format: ≈ 16:9', 'Format: ≈ 16:9');
}

function updateSizeDisplay() {
  const { panelW, panelH } = getPanelDims();
  const colsInput = document.getElementById('colsVal');
  const rowsInput = document.getElementById('rowsVal');
  // Während der Eingabe nicht überschreiben
  const fmtSize = IS_FEST ? (v) => v.toFixed(2).replace('.', DEC) : fmtM;
  if (document.activeElement !== colsInput) colsInput.value = fmtSize(state.cols * panelW);
  if (document.activeElement !== rowsInput) rowsInput.value = fmtSize(state.rows * panelH);
  const L = getLayout();
  const rowsCount = [L.bigRows, L.smallRows].filter(Boolean).join(' + ');
  const nCols = IS_FEST ? L.cols : state.cols;
  const nRows = IS_FEST ? state.rows : L.bigRows + L.smallRows;
  document.getElementById('colsPanelsLabel').innerHTML = `${nCols} Panel${nCols === 1 ? '' : 's'}<br>${tr('nebeneinander', 'wide')}`;
  document.getElementById('rowsPanelsLabel').innerHTML = IS_FEST && L.small && L.big
    ? `${nRows}× 960 / ${nRows * 2}× 480<br>${tr('übereinander', 'high')}`
    : `${IS_FEST ? nRows : rowsCount} Panel${nRows === 1 ? '' : 's'}<br>${tr('übereinander', 'high')}`;
  document.getElementById('panelTotal').innerHTML = `<b>${tr('Gesamt', 'Total')}: ${L.total} Panels</b><br>${panelMixText(L)}`
    + (state.ratio169 ? `<br><span class="ratio-note">${ratioText()}</span>` : '') + minNoteHtml();
  const note = document.getElementById('sizeNote');
  if (note) note.textContent = tr('Die Wand besteht aus Panels mit 960 × 960 mm, bei Zwischengrößen kommen am Rand Panels mit 640 × 480 mm dazu.',
    'The wall is built from 960 × 960 mm panels. For in-between sizes, 640 × 480 mm panels are added at the edge.');
}

// Eingetippte Meter auf 50 cm runden (Komma oder Punkt erlaubt).
function applySizeInput(input, key) {
  const { panelW, panelH } = getPanelDims();
  const unit = key === 'cols' ? panelW : panelH;
  const meters = parseFloat(String(input.value).replace(',', '.').replace(/[^0-9.]/g, ''));
  if (!isNaN(meters) && meters > 0) {
    state[key] = clamp(Math.round(meters / unit), LIMITS[key][0], LIMITS[key][1]);
    if (state.ratio169) snap169(key);
  }
  input.blur();
  updateSizeDisplay();
  rebuild();
}
[['colsVal', 'cols'], ['rowsVal', 'rows']].forEach(([id, key]) => {
  const input = document.getElementById(id);
  input.addEventListener('focus', () => input.select());
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') applySizeInput(input, key); });
  input.addEventListener('change', () => applySizeInput(input, key));
});

document.getElementById('colsMinus').addEventListener('click', () => {
  if (minusBlocked('cols')) { flashMinNote(); return; }
  if (!step169(-1)) state.cols = clamp(state.cols - 1, ...LIMITS.cols);
  updateSizeDisplay();
  rebuild();
});
document.getElementById('colsPlus').addEventListener('click', () => {
  if (!step169(1)) state.cols = clamp(state.cols + 1, ...LIMITS.cols);
  updateSizeDisplay();
  rebuild();
});
document.getElementById('rowsMinus').addEventListener('click', () => {
  if (minusBlocked('rows')) { flashMinNote(); return; }
  if (!step169(-1)) state.rows = clamp(state.rows - 1, ...LIMITS.rows);
  updateSizeDisplay();
  rebuild();
});
document.getElementById('rowsPlus').addEventListener('click', () => {
  if (!step169(1)) state.rows = clamp(state.rows + 1, ...LIMITS.rows);
  updateSizeDisplay();
  rebuild();
});

document.getElementById('pitchSelect').addEventListener('change', (e) => {
  state.pitch = parseFloat(e.target.value);
  // Figur springt auf den neuen empfohlenen Abstand; danach frei verstellbar.
  state.personDist = viewingDistanceForPitch(state.pitch);
  updateDistDisplay();
  rebuild();
});
document.getElementById('segController').addEventListener('click', (e) => {
  const btn = e.target.closest('.seg-btn'); if (!btn) return;
  state.controller = btn.getAttribute('data-val');
  updateControllerUI();
  updateConfigPreview();
});
document.getElementById('gobToggle').addEventListener('change', (e) => {
  state.gob = e.target.checked;
  rebuild();
});
document.getElementById('ratio169').addEventListener('change', (e) => {
  state.ratio169 = e.target.checked;
  rebuild();
});

/* ------------------------------ CONFIG TEXT -------------------------------- */

function buildConfigText() {
  const L = getLayout();
  const totalWidth = L.totalWidth.toFixed(1);
  const totalHeight = L.totalHeight.toFixed(1);
  const totalWeight = Math.round(L.weight);
  if (EN) return buildConfigTextEn(L, totalWidth, totalHeight, totalWeight);
  const mountLabel = { truss: 'Hängend an Traverse (Hanging Bars)', wall: 'Feststehend / schwebend an der Wand', floor: 'Auf dem Boden (Ground Beam + Stacking Structures)',
    fixed: 'Wandmontage, Front-Service, inkl. Wandhalterung' }[state.mount];
  if (IS_FEST) {
    return [
      'Bereich: Festinstallation',
      `Einsatzort: ${state.location === 'indoor' ? 'Indoor' : 'Outdoor'}`,
      `Wandgröße: ${L.totalWidth.toFixed(2)} × ${L.totalHeight.toFixed(2)} m${state.ratio169 ? ' (16:9-Raster)' : ''}`,
      `Panels: ${[L.big ? `${L.big} × 960 × 960 mm` : '', L.small ? `${L.small} × 640 × 480 mm` : ''].filter(Boolean).join(' + ')} (gesamt ${L.total})`,
      `Pixel Pitch: P${state.pitch}`,
      `Auflösung ca.: ${Math.round((L.totalWidth * 1000) / state.pitch)} × ${Math.round((L.totalHeight * 1000) / state.pitch)} px`,
      `Empf. Betrachtungsabstand ca.: ${viewingDistanceForPitch(state.pitch).toFixed(1)} m`,
      `Montage: ${mountLabel}`,
      `GOB-Beschichtung: ${state.gob ? 'Ja' : 'Nein'}`,
      `Controller: ${controllerTypeLabel()}, ${pickController() || 'mehrere Controller (Beratung)'}`,
      `Gewicht ca.: ${totalWeight} kg (ca. ${CONFIG.fest.weightPerM2} kg/m²)`
    ].join('\n');
  }

  const lines = [
    `Bereich: ${document.body.dataset.track === 'fest' ? 'Festinstallation' : 'Mobil (Events / Vermietung)'}`,
    `Einsatzort: ${state.location === 'indoor' ? 'Indoor' : 'Outdoor'}`,
    `Wandgröße: ${totalWidth} × ${totalHeight} m${state.ratio169 ? ' (16:9-Raster)' : ''}`,
    `Panels: ${L.big} × 0,5 × 1 m (hochkant)${L.small ? ` + ${L.small} × 0,5 × 0,5 m (oberste Reihe)` : ''}`,
    `Panelanzahl gesamt: ${L.total}`,
    `Pixel Pitch: P${state.pitch}`,
    `Auflösung ca.: ${Math.round((totalWidth * 1000) / state.pitch)} × ${Math.round((totalHeight * 1000) / state.pitch)} px`,
    `Empf. Betrachtungsabstand ca.: ${viewingDistanceForPitch(state.pitch).toFixed(1)} m`,
    `Aufbauart: ${mountLabel}`,
    `GOB-Beschichtung: ${state.gob ? 'Ja' : 'Nein'}`,
    `Controller: ${controllerTypeLabel()}, ${pickController() || 'mehrere Controller (Beratung)'}`,
    `Gewicht ca.: ${totalWeight} kg (inkl. Kabel)`
  ];
  return lines.join('\n');
}

// Englische Fassung der Konfiguration (Formular, PDF)
function buildConfigTextEn(L, totalWidth, totalHeight, totalWeight) {
  const mountLabel = { truss: 'Flown from truss (hanging bars)', wall: 'Freestanding / floating at a wall', floor: 'Ground stacked (ground beam + stacking structures)',
    fixed: 'Wall mounted, front service, wall bracket included' }[state.mount];
  const loc = state.location === 'indoor' ? 'Indoor' : 'Outdoor';
  const res = (w, h) => `${Math.round((w * 1000) / state.pitch)} × ${Math.round((h * 1000) / state.pitch)} px`;
  if (IS_FEST) {
    return [
      'Category: Fixed installation',
      `Location: ${loc}`,
      `Wall size: ${L.totalWidth.toFixed(2)} × ${L.totalHeight.toFixed(2)} m${state.ratio169 ? ' (16:9 grid)' : ''}`,
      `Panels: ${[L.big ? `${L.big} × 960 × 960 mm` : '', L.small ? `${L.small} × 640 × 480 mm` : ''].filter(Boolean).join(' + ')} (total ${L.total})`,
      `Pixel pitch: P${state.pitch}`,
      `Resolution approx.: ${res(L.totalWidth, L.totalHeight)}`,
      `Recommended viewing distance approx.: ${viewingDistanceForPitch(state.pitch).toFixed(1)} m`,
      `Mounting: ${mountLabel}`,
      `GOB coating: ${state.gob ? 'Yes' : 'No'}`,
      `Controller: ${controllerTypeLabel()}, ${pickController() || 'several controllers (advice)'}`,
      `Weight approx.: ${totalWeight} kg (approx. ${CONFIG.fest.weightPerM2} kg/m²)`
    ].join('\n');
  }
  return [
    'Category: Mobile (events / rental)',
    `Location: ${loc}`,
    `Wall size: ${totalWidth} × ${totalHeight} m${state.ratio169 ? ' (16:9 grid)' : ''}`,
    `Panels: ${L.big} × 0.5 × 1 m (portrait)${L.small ? ` + ${L.small} × 0.5 × 0.5 m (top row)` : ''}`,
    `Total panels: ${L.total}`,
    `Pixel pitch: P${state.pitch}`,
    `Resolution approx.: ${res(totalWidth, totalHeight)}`,
    `Recommended viewing distance approx.: ${viewingDistanceForPitch(state.pitch).toFixed(1)} m`,
    `Setup: ${mountLabel}`,
    `GOB coating: ${state.gob ? 'Yes' : 'No'}`,
    `Controller: ${controllerTypeLabel()}, ${pickController() || 'several controllers (advice)'}`,
    `Weight approx.: ${totalWeight} kg (incl. cables)`
  ].join('\n');
}

function updateConfigPreview() {
  const el = document.getElementById('configPreview');
  if (el) el.textContent = buildConfigText();
}

/* ------------------------------- MODAL / SEND ------------------------------ */

const modalOverlay = document.getElementById('modalOverlay');
document.getElementById('openModalBtn').addEventListener('click', () => {
  updateConfigPreview();
  document.getElementById('formView').style.display = 'block';
  document.getElementById('successBox').classList.remove('show');
  showFormError('');
  modalOverlay.classList.add('open');
});
document.getElementById('closeModalBtn').addEventListener('click', () => modalOverlay.classList.remove('open'));
document.getElementById('modalCloseX').addEventListener('click', () => modalOverlay.classList.remove('open'));
modalOverlay.addEventListener('click', (e) => { if (e.target === modalOverlay) modalOverlay.classList.remove('open'); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modalOverlay.classList.remove('open'); });
document.getElementById('closeSuccessBtn').addEventListener('click', () => modalOverlay.classList.remove('open'));

document.getElementById('privacyLink').href = CONFIG.privacyUrl;

function showFormError(html) {
  const el = document.getElementById('formError');
  el.innerHTML = html;
  el.classList.toggle('show', !!html);
}

function validateForm() {
  const name = document.getElementById('fName');
  const email = document.getElementById('fEmail');
  const consent = document.getElementById('fConsent');
  const problems = [];
  name.classList.toggle('invalid', !name.value.trim());
  if (!name.value.trim()) problems.push(tr('Name', 'name'));
  const emailOk = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim());
  email.classList.toggle('invalid', !emailOk);
  if (!emailOk) problems.push(tr('gültige E-Mail-Adresse', 'a valid email address'));
  const phone = document.getElementById('fPhone');
  const phoneOk = (phone.value.match(/\d/g) || []).length >= 6;
  phone.classList.toggle('invalid', !phoneOk);
  if (!phoneOk) problems.push(tr('Telefonnummer', 'phone number'));
  consent.closest('.consent-row').classList.toggle('invalid', !consent.checked);
  if (!consent.checked) problems.push('Einwilligung zum Datenschutz');
  return problems;
}

function mailtoFallbackLink(payload) {
  const body = encodeURIComponent(
    EN
      ? `Name: ${payload.fields.name}\nCompany: ${payload.fields.company}\nEmail: ${payload.fields.email}\nPhone: ${payload.fields.phone}\n\nMessage:\n${payload.fields.message}\n\n--- Configuration ---\n${payload.konfiguration}`
      : `Name: ${payload.fields.name}\nFirma: ${payload.fields.company}\nE-Mail: ${payload.fields.email}\nTelefon: ${payload.fields.phone}\n\nNachricht:\n${payload.fields.message}\n\n--- Konfiguration ---\n${payload.konfiguration}`
  );
  return `mailto:${CONFIG.recipientEmail}?subject=${encodeURIComponent(tr('LEDWALL Konfigurator Anfrage', 'LEDWALL configurator request'))}&body=${body}`;
}

// fetch mit Zeitlimit: antwortet der Dienst nicht, wird abgebrochen
async function postJson(url, body, ms) {
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), ms);
  try {
    const res = await fetch(url, {
      method: 'POST',
      signal: abort.signal,
      headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || String(data.success) !== 'true') throw new Error(data.message || `HTTP ${res.status}`);
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// Versand über den Cloudflare Worker: Mail an uns im eigenen Design + Bestätigung an den Kunden
function sendViaWorker(payload) {
  if (!CONFIG.mailEndpoint) return Promise.reject(new Error('kein mailEndpoint'));
  const L = getLayout();
  const fmt = IS_FEST ? (v) => v.toFixed(2).replace('.', DEC) : fmtM;
  return postJson(CONFIG.mailEndpoint, {
    ...payload.fields,
    size: `${fmt(L.totalWidth)} × ${fmt(L.totalHeight)} m`,
    area: `${IS_FEST ? 'Festinstallation' : 'Mobil'} · ${state.location === 'indoor' ? 'Indoor' : 'Outdoor'}`,
    lang: EN ? 'en' : 'de',
    link: shareUrl(),
    config: payload.konfiguration
  }, 12000);
}

// Ersatzweg: FormSubmit (Standard-Design, keine Kundenbestätigung)
function sendViaFormSubmit(payload) {
  return postJson(`https://formsubmit.co/ajax/${CONFIG.recipientEmail}`, {
    _subject: `${tr('LEDWALL Konfigurator Anfrage', 'LEDWALL Konfigurator Anfrage (EN)')} – ${payload.fields.name}${payload.fields.company ? ' (' + payload.fields.company + ')' : ''}`,
    _replyto: payload.fields.email,
    _template: 'box',
    _captcha: 'false',
    Name: payload.fields.name,
    Firma: payload.fields.company || '–',
    'E-Mail': payload.fields.email,
    Telefon: payload.fields.phone || '–',
    Nachricht: payload.fields.message || '–',
    Konfiguration: payload.konfiguration
  }, 15000);
}

const submitBtn = document.getElementById('submitBtn');
submitBtn.addEventListener('click', async () => {
  showFormError('');
  const problems = validateForm();
  if (problems.length) {
    showFormError(tr(`Bitte ergänzen: ${problems.join(', ')}.`, `Please add: ${problems.join(', ')}.`));
    return;
  }

  const payload = {
    type: 'ledwall-konfigurator-anfrage',
    fields: {
      name: document.getElementById('fName').value.trim(),
      company: document.getElementById('fCompany').value.trim(),
      email: document.getElementById('fEmail').value.trim(),
      phone: document.getElementById('fPhone').value.trim(),
      message: document.getElementById('fMessage').value.trim()
    },
    hiddenFieldName: CONFIG.hiddenFieldName,
    konfiguration: buildConfigText()
  };

  // Spam-Bot hat das unsichtbare Feld ausgefüllt: so tun, als wäre alles gut.
  if (document.getElementById('fHoney').value) {
    document.getElementById('formView').style.display = 'none';
    document.getElementById('successBox').classList.add('show');
    return;
  }

  // Tracking: nur Eckdaten der Wand, keine Kontaktdaten
  track('generate_lead', { firma_angegeben: payload.fields.company ? 'ja' : 'nein' });

  submitBtn.disabled = true;
  submitBtn.textContent = tr('Wird gesendet …', 'Sending …');
  try {
    // Zuerst über den Worker (Brevo), bei Fehler über FormSubmit
    try {
      await sendViaWorker(payload);
    } catch (err) {
      console.warn('Worker-Versand fehlgeschlagen, nutze FormSubmit:', err);
      await sendViaFormSubmit(payload);
    }
    document.getElementById('formView').style.display = 'none';
    document.getElementById('successBox').classList.add('show');
  } catch (err) {
    console.error('Anfrage konnte nicht gesendet werden:', err);
    showFormError(tr(`Die Anfrage konnte leider nicht gesendet werden. Bitte versuch es erneut oder schreib uns direkt per <a href="${mailtoFallbackLink(payload)}">E-Mail an ${CONFIG.recipientEmail}</a>.`,
      `Sorry, your request could not be sent. Please try again or email us directly at <a href="${mailtoFallbackLink(payload)}">${CONFIG.recipientEmail}</a>.`));
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = tr('Anfrage absenden', 'Send request');
  }
});

/* ------------------------------ TEILEN ------------------------------------- */

function showToast(text) {
  let el = document.querySelector('.toast');
  if (!el) { el = document.createElement('div'); el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = text;
  el.classList.add('show');
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => el.classList.remove('show'), 2200);
}

// Konfiguration steckt im Link (#…), damit ein Empfänger dieselbe Wand sieht.
function configToHash() {
  const q = new URLSearchParams({
    ort: state.location, aufbau: state.mount,
    b: state.cols, hm: state.rows, pitch: state.pitch,
    gob: state.gob ? 1 : 0, ctrl: state.controller === 'wireless' ? 'w' : 'k', abstand: state.personDist, f169: state.ratio169 ? 1 : 0,

    inhalt: state.content === 'custom' ? 'logo' : state.content
  });
  return '#' + q.toString();
}
function applyHash() {
  const q = new URLSearchParams(location.hash.slice(1));
  if (!q.has('ort')) return false;
  const pick = (v, allowed, def) => (allowed.includes(v) ? v : def);
  state.location = pick(q.get('ort'), ['indoor', 'outdoor'], state.location);
  if (IS_FEST) state.panelType = 'mix';
  state.mount = pick(q.get('aufbau'), ['truss', 'wall', 'floor', 'fixed'], state.mount);
  // Aufbauart, die es in diesem Konfigurator nicht gibt (z. B. Wand bei Mobil), auf Standard zurücksetzen
  if (IS_FEST) state.mount = 'fixed';
  else if (!document.querySelector(`#segMount [data-val="${state.mount}"]`)) state.mount = 'truss';

  const num = (k, def) => { const n = parseFloat(q.get(k)); return isNaN(n) ? def : n; };
  state.cols = clamp(Math.round(num('b', state.cols)), LIMITS.cols[0], LIMITS.cols[1]);
  // alte Links: h = Panelreihen des gewählten Typs (0,5 × 1 m zählte doppelt)
  const legacyRows = q.has('h') ? num('h', 3) * (q.get('panel') === '0.5x0.5' ? 1 : 2) : state.rows;
  state.rows = clamp(Math.round(num('hm', legacyRows)), LIMITS.rows[0], LIMITS.rows[1]);
  const pitch = num('pitch', state.pitch);
  // Pitch, den es nicht (mehr) gibt (alte Links, z. B. P1.5 / P2 / P6), auf den nächstliegenden setzen
  const pl = pitchesFor(state.location);
  state.pitch = pl.reduce((best, p) => (Math.abs(p - pitch) < Math.abs(best - pitch) ? p : best), pl[0]);
  state.gob = q.get('gob') === '1' && state.location === 'indoor';
  state.ratio169 = q.get('f169') === '1';
  state.controller = q.get('ctrl') === 'w' ? 'wireless' : 'cable';
  document.getElementById('ratio169').checked = state.ratio169;
  state.personDist = clamp(num('abstand', viewingDistanceForPitch(state.pitch)), 1, state.location === 'outdoor' ? 30 : 20);
  state.content = pick(q.get('inhalt'), IS_FEST ? ['logo', 'promo', 'score'] : ['logo', 'pink', 'promo', 'score'], state.content);
  // Oberfläche nachziehen
  setActive(document.getElementById('segLocation'), state.location);
  if (document.getElementById('segMount')) setActive(document.getElementById('segMount'), state.mount);
  setActive(document.getElementById('segContent'), state.content);
  updateContentButtons();
  document.getElementById('pitchSelect').value = String(state.pitch);
  document.getElementById('gobToggle').checked = state.gob;
  return true;
}
function shareUrl() {
  return location.href.split('#')[0] + configToHash();
}

document.getElementById('shareLinkBtn').addEventListener('click', async () => {
  const url = shareUrl();
  history.replaceState(null, '', configToHash());
  if (navigator.share && window.matchMedia('(hover:none)').matches) {
    try { await navigator.share({ title: tr('LED-Wand Konfiguration', 'LED wall configuration'), url }); return; } catch (e) { /* abgebrochen */ }
  }
  try {
    await navigator.clipboard.writeText(url);
    showToast(tr('Link kopiert ✓', 'Link copied ✓'));
  } catch (e) {
    window.prompt(tr('Link zum Kopieren:', 'Link to copy:'), url);
  }
});

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Vollbild: echtes Vollbild, auch im iframe (braucht allow="fullscreen").
// Geht das nicht (iframe ohne Freigabe, iPhone), öffnet sich der Konfigurator mit gleicher Konfiguration in einem neuen Tab.
(function () {
  const btn = document.getElementById('fullscreenBtn');
  if (!btn) return;
  const root = document.documentElement;
  const canFs = !!(document.fullscreenEnabled || document.webkitFullscreenEnabled);
  const inFrame = window.parent !== window;
  if (!canFs && !inFrame) { btn.style.display = 'none'; return; }
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const label = document.getElementById('fullscreenLabel');
  const sync = () => {
    label.textContent = fsEl() ? tr('Beenden', 'Exit') : tr('Vollbild', 'Fullscreen');
    btn.classList.toggle('active', !!fsEl());
    window.dispatchEvent(new Event('resize'));
  };
  // Pulsieren, bis der Button einmal geklickt wurde (gemerkt im Browser)
  let seen = false;
  try { seen = localStorage.getItem('lw360-fs-seen') === '1'; } catch (e) {}
  if (!seen) btn.classList.add('pulse');
  document.addEventListener('fullscreenchange', sync);
  document.addEventListener('webkitfullscreenchange', sync);
  btn.addEventListener('click', () => {
    btn.classList.remove('pulse');
    try { localStorage.setItem('lw360-fs-seen', '1'); } catch (e) {}
    if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
    if (canFs) {
      const req = root.requestFullscreen || root.webkitRequestFullscreen;
      const p = req.call(root);
      if (p && p.catch) p.catch(() => window.open(location.href.split('#')[0] + configToHash(), '_blank'));
    } else {
      window.open(location.href.split('#')[0] + configToHash(), '_blank');
    }
    track('fullscreen', {});
  });
})();

document.getElementById('pdfBtn').addEventListener('click', () => {
  // Bild direkt nach dem Rendern abgreifen (ohne preserveDrawingBuffer).
  renderer.render(scene, camera);
  const img = renderer.domElement.toDataURL('image/jpeg', 0.9);
  const date = new Date().toLocaleDateString(tr('de-DE', 'en-GB'));
  const rows = buildConfigText().split('\n').map((line) => {
    const k = line.indexOf(':');
    return `<tr><td>${escapeHtml(line.slice(0, k))}</td><td>${escapeHtml(line.slice(k + 1).trim())}</td></tr>`;
  }).join('');
  const w = window.open('', '_blank');
  if (!w) { showToast(tr('Bitte Pop-ups erlauben, um das PDF zu erstellen.', 'Please allow pop-ups to create the PDF.')); return; }
  w.document.write(`<!DOCTYPE html><html lang="${tr('de', 'en')}"><head><meta charset="UTF-8"><title>${tr('LED-Wand Konfiguration', 'LED wall configuration')} ${date}</title>
<style>
  body{font-family:Inter,Arial,sans-serif;color:#111;margin:32px;}
  h1{font-size:22px;margin:0 0 4px;} .sub{color:#666;font-size:12px;margin:0 0 18px;}
  img{width:100%;border-radius:8px;margin-bottom:18px;}
  table{width:100%;border-collapse:collapse;font-size:13px;}
  td{padding:7px 4px;border-bottom:1px solid #e5e5e5;} td:first-child{color:#666;width:45%;}
  .foot{margin-top:22px;font-size:12px;color:#444;line-height:1.6;word-break:break-all;}
  a{color:#e7007f;}
  @page{margin:14mm;}
</style></head><body>
<h1>${tr('LED-Wand Konfiguration', 'LED wall configuration')}</h1>
<p class="sub">${tr('Erstellt am', 'Created on')} ${date}</p>
<img src="${img}" alt="${tr('Vorschau der LED-Wand', 'LED wall preview')}">
<table>${rows}</table>
<p class="foot">${tr('Konfiguration online öffnen', 'Open configuration online')}: <a href="${escapeHtml(shareUrl())}">${escapeHtml(shareUrl())}</a><br>
${tr('Angebot anfragen', 'Request a quote')}: <a href="mailto:${CONFIG.recipientEmail}">${CONFIG.recipientEmail}</a></p>
<script>window.onload=function(){setTimeout(function(){window.print();},300);};<\/script>
</body></html>`);
  w.document.close();
});

/* --------------------------- INFO TOOLTIPS (i) ------------------------------ */

document.querySelectorAll('.info-btn').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    const wrap = btn.closest('.info-wrap');
    const wasOpen = wrap.classList.contains('open');
    document.querySelectorAll('.info-wrap.open').forEach((w) => w.classList.remove('open'));
    if (!wasOpen) {
      wrap.classList.add('open');
      // am Handy nicht über den Bildschirmrand hinausragen lassen
      const pop = wrap.querySelector('.tooltip-pop');
      pop.style.left = '0px';
      const r = pop.getBoundingClientRect();
      const over = r.right - (window.innerWidth - 12);
      if (over > 0) pop.style.left = `${-Math.min(over, r.left - 12)}px`;
      // unten verdeckt (z. B. vom Angebots-Button)? Dann nach oben öffnen
      wrap.classList.remove('up');
      const cta = document.querySelector('.cta-wrap');
      const limit = Math.min(window.innerHeight, cta ? cta.getBoundingClientRect().top : Infinity) - 8;
      if (pop.getBoundingClientRect().bottom > limit) wrap.classList.add('up');
    }
  });
});
document.addEventListener('click', () => {
  document.querySelectorAll('.info-wrap.open').forEach((w) => w.classList.remove('open'));
});

/* --------------------------------- INIT ------------------------------------ */

/* ------------------------------- TRACKING ---------------------------------
   Jede Aktion geht als Event in window.dataLayer (Google Tag Manager / GA4) und,
   wenn der Konfigurator per iframe eingebettet ist, zusätzlich per postMessage an
   die Webseite: { source: 'ledwall360-konfigurator', event, ...Parameter }.
   Es werden keine Kontaktdaten übertragen, nur Eckdaten der Wand.
   ------------------------------------------------------------------------- */
window.dataLayer = window.dataLayer || [];
function trackParams() {
  const L = getLayout();
  return {
    konfigurator: TRACK, sprache: EN ? 'en' : 'de',
    breite_m: +L.totalWidth.toFixed(2), hoehe_m: +L.totalHeight.toFixed(2),
    flaeche_m2: +(L.totalWidth * L.totalHeight).toFixed(2),
    pitch: 'P' + state.pitch, einsatzort: state.location, aufbauart: state.mount,
    format_16_9: state.ratio169 ? 'ja' : 'nein',
    eingebettet: window.parent !== window ? 'ja' : 'nein'
  };
}
function track(event, extra) {
  const data = Object.assign({ event }, trackParams(), extra || {});
  window.dataLayer.push(data);
  if (window.parent !== window) {
    try { window.parent.postMessage(Object.assign({ source: 'ledwall360-konfigurator' }, data), '*'); } catch (e) { /* egal */ }
  }
}
// Änderungen an der Wand: erstes Ändern = "aktiv", danach pro Feld höchstens ein Event je 2 s
const TRACK_FIELDS = {
  colsMinus: 'breite', colsPlus: 'breite', colsVal: 'breite',
  rowsMinus: 'hoehe', rowsPlus: 'hoehe', rowsVal: 'hoehe',
  segLocation: 'einsatzort', segMount: 'aufbauart', pitchSelect: 'pitch', pitchRecoBtn: 'pitch',
  segContent: 'inhalt', contentFile: 'inhalt', gobToggle: 'gob', distRange: 'abstand', ratio169: 'format_16_9'
};
let trackedActive = false;
const trackTimers = {};
function onTrackedChange(e) {
  let el = e.target;
  while (el && el !== document && !(el.id && TRACK_FIELDS[el.id])) el = el.parentNode;
  if (!el || el === document) return;
  if (e.type === 'click' && (el.tagName === 'INPUT' || el.tagName === 'SELECT')) return;
  if (e.type === 'click' && el.id.startsWith('seg') && !e.target.closest('.seg-btn')) return;
  const feld = TRACK_FIELDS[el.id];
  if (!trackedActive) { trackedActive = true; track('konfigurator_aktiv', { feld }); }
  clearTimeout(trackTimers[feld]);
  trackTimers[feld] = setTimeout(() => track('konfiguration_geaendert', { feld }), 2000);
}
['click', 'change'].forEach((t) => document.addEventListener(t, onTrackedChange));
document.getElementById('openModalBtn').addEventListener('click', () => track('anfrage_geoeffnet'));
document.getElementById('shareLinkBtn').addEventListener('click', () => track('link_geteilt'));
document.getElementById('pdfBtn').addEventListener('click', () => track('pdf_erstellt'));
// Google Tag Manager nur laden, wenn eine Container-ID eingetragen ist und der Konfigurator
// direkt aufgerufen wird. Eingebettet übernimmt die Webseite das Tracking (postMessage), sonst doppelt gezählt.
// Consent Mode v2: bis zur Einwilligung (Cookie-Banner im GTM) ist alles abgelehnt.
if (CONFIG.gtmId && window.parent === window) {
  window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
  window.gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500 });
  window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
  const gtm = document.createElement('script');
  gtm.async = true;
  gtm.src = 'https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(CONFIG.gtmId);
  document.head.appendChild(gtm);
}

resize();
state.personDist = viewingDistanceForPitch(state.pitch);
applyHash();
if (IS_FEST && state.location === 'outdoor') Object.assign(orbit, { theta: -0.35, phi: 1.48, radius: 28 });
syncPitchOptions();
applyEnvironment();
updateGobVisibility();
updateDistDisplay();
// Auf dem Desktop startet die Infobox ausgeklappt, am Handy eingeklappt
if (!window.matchMedia('(max-width: 860px)').matches) document.getElementById('hud').classList.remove('collapsed');
rebuild();
track('konfigurator_geladen');
animate();

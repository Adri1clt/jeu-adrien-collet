if (typeof THREE === "undefined") {
  document.getElementById("jeu").innerHTML = "<p style='padding:24px'>Three.js n'a pas pu être chargé (vérifie la connexion).</p>";
  throw new Error("THREE manquant");
}
const $ = id => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ===================== Réglages faciles à modifier =====================
const W = 960, H = 600, S = 0.078;                 // S : échelle entre coordonnées du jeu et monde 3D
const CENTRE_X = 2200, CENTRE_Y = 1250, LIMITE_X = 4400, LIMITE_Y = 2500;
const N_TOURS = 8;
const VITESSE_BASE = 300;
const DEMI_PISTE = 105;                            // demi-largeur de la route (piste plus large)
const LIM = DEMI_PISTE + 6;                        // limite de déplacement du centre d'un kart (contre les rambardes)
const NB_CP = 12;                                  // points de contrôle par tour
const ECH = 900;                                   // nombre de points qui décrivent la route
const DIFFICULTES = {
  facile:    { vitesseIA: 0.84, virageIA: 1.7,  tirDelai: 4.5, poussee: 0.85 },
  normal:    { vitesseIA: 0.96, virageIA: 2.15, tirDelai: 2.8, poussee: 1.0 },
  difficile: { vitesseIA: 1.08, virageIA: 2.6,  tirDelai: 1.6, poussee: 1.2 }
};
// Zones sur le circuit : f = position le long de la piste (0 à 1), off = décalage latéral, r = rayon
const ZONES_DEF = [
  { type: "boost", f: 0.04, off: -40 }, { type: "boue", f: 0.14, off: 45, r: 62 },  { type: "eau", f: 0.22, off: -45, r: 62 },
  { type: "boost", f: 0.33, off: 40 },  { type: "boue", f: 0.48, off: -45, r: 62 }, { type: "eau", f: 0.57, off: 45, r: 62 },
  { type: "boost", f: 0.66, off: -35 }, { type: "boue", f: 0.75, off: 45, r: 62 },  { type: "eau", f: 0.83, off: -45, r: 62 },
  { type: "boost", f: 0.92, off: 40 }
];
const BOITES_F = [0.09, 0.28, 0.40, 0.52, 0.70, 0.88];   // emplacements des boîtes à bonus
const ITEMS = { turbo: ["🚀", "FUSÉE"], ballon: ["⚽", "BALLON"], banane: ["🍌", "BANANE"], missile: ["🎯", "MISSILE"] };

// Circuit ovale avec des virages doux
const P = Array.from({ length: 16 }, (_, i) => {
  const t = (i / 16) * Math.PI * 2;
  const r = 1 + 0.14 * Math.cos(3 * t) + 0.08 * Math.sin(2 * t);
  return [CENTRE_X + 1700 * Math.cos(t) * r, CENTRE_Y + 900 * Math.sin(t) * r];
});

const PERSOS = [
  { nom: "Le Dribbleur",   num: 7,  col: "#ff3b3b", peau: "#f1c27d", v: 2, m: 4 },
  { nom: "Mur d'Acier",    num: 5,  col: "#2f6bff", peau: "#8d5524", v: 4, m: 2 },
  { nom: "Le Buteur",      num: 9,  col: "#ff8a00", peau: "#e0ac69", v: 5, m: 1 },
  { nom: "Gardien Éclair", num: 1,  col: "#1fc44b", peau: "#c68642", v: 3, m: 3 },
  { nom: "Le Capitaine",   num: 10, col: "#a24bff", peau: "#f1c27d", v: 3, m: 3 },
  { nom: "Le Magicien",    num: 11, col: "#00c2e0", peau: "#ffdbac", v: 1, m: 5 },
  { nom: "Le Tacleur",     num: 4,  col: "#ff4fa3", peau: "#8d5524", v: 4, m: 2 },
  { nom: "Le Sprinter",    num: 14, col: "#ffd60a", peau: "#c68642", v: 5, m: 1 },
  { nom: "Le Métronome",   num: 8,  col: "#14b8a6", peau: "#e0ac69", v: 3, m: 3 },
  { nom: "Le Feu Follet",  num: 17, col: "#c2410c", peau: "#ffdbac", v: 2, m: 4 },
  { nom: "La Légende",     num: 99, col: "#1e3a8a", peau: "#f1c27d", v: 4, m: 2 },
  { nom: "Le Rookie",      num: 21, col: "#e5e7eb", peau: "#8d5524", v: 3, m: 3 }
];
const KARTS = [
  { nom: "Le Classique", col: "#ff3b3b", accent: "#ffffff", forme: "classique", v: 3, m: 3, a: 3, desc: "Équilibré" },
  { nom: "La Fusée",     col: "#ffd60a", accent: "#ff3b3b", forme: "fusee",     v: 5, m: 2, a: 2, desc: "Ultra rapide" },
  { nom: "Le Drifteur",  col: "#00c2e0", accent: "#ffd60a", forme: "drift",     v: 2, m: 5, a: 3, desc: "Virages serrés" },
  { nom: "Le Costaud",   col: "#a24bff", accent: "#ffd60a", forme: "costaud",   v: 3, m: 2, a: 5, desc: "Reprend vite" }
];
const f = x => 0.85 + 0.05 * x;

// ===================== Scène 3D =====================
const rendu = new THREE.WebGLRenderer({ antialias: true });
rendu.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
rendu.setSize(W, H);
$("scene").appendChild(rendu.domElement);
const scene = new THREE.Scene();
scene.background = new THREE.Color("#7fd4ff");
scene.fog = new THREE.Fog("#7fd4ff", 160, 650);
const cam = new THREE.PerspectiveCamera(65, W / H, 0.5, 1000);
scene.add(new THREE.HemisphereLight("#ffffff", "#7cd36b", 0.95));
const soleil = new THREE.DirectionalLight("#fff3cf", 0.65);
soleil.position.set(35, 70, 25);
scene.add(soleil);

// Herbe en damier
const cvHerbe = document.createElement("canvas"); cvHerbe.width = cvHerbe.height = 64;
const ctxHerbe = cvHerbe.getContext("2d");
ctxHerbe.fillStyle = "#5fd35f"; ctxHerbe.fillRect(0, 0, 64, 64);
ctxHerbe.fillStyle = "#4cc24c"; ctxHerbe.fillRect(0, 0, 32, 32); ctxHerbe.fillRect(32, 32, 32, 32);
const texHerbe = new THREE.CanvasTexture(cvHerbe);
texHerbe.wrapS = texHerbe.wrapT = THREE.RepeatWrapping; texHerbe.repeat.set(140, 140);
const herbe = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400), new THREE.MeshLambertMaterial({ map: texHerbe }));
herbe.rotation.x = -Math.PI / 2; scene.add(herbe);

// Courbe lisse du circuit
const courbe = new THREE.CatmullRomCurve3(P.map(p => new THREE.Vector3(p[0], 0, p[1])), true, "centripetal");
const C = courbe.getSpacedPoints(ECH).slice(0, ECH).map(v => [v.x, v.z]);
const M = C.length;
const tangentes = C.map((_, i) => {
  const a = C[(i + M - 3) % M], b = C[(i + 3) % M];
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1;
  return [dx / l, dy / l];
});

function ruban(demi, y, couleur) {
  const pos = [], col = [], idx = [], L = [], R = [];
  let n = 0;
  for (let i = 0; i < M; i++) {
    const tx = tangentes[i][0], tz = tangentes[i][1];
    L.push([C[i][0] - tz * demi, C[i][1] + tx * demi]);
    R.push([C[i][0] + tz * demi, C[i][1] - tx * demi]);
  }
  for (let i = 0; i < M; i++) {
    const c = couleur(i); if (!c) continue;
    const j = (i + 1) % M;
    [L[i], R[i], L[j], R[j]].forEach(p => {
      pos.push((p[0] - CENTRE_X) * S, y, (p[1] - CENTRE_Y) * S);
      col.push(c.r, c.g, c.b);
    });
    idx.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); n += 4;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
}
const cBlanc = new THREE.Color("#ffffff"), cRouge = new THREE.Color("#ff2d2d"), cAsphalte = new THREE.Color("#47587d");
ruban(DEMI_PISTE + 20, 0.03, i => Math.floor(i / 8) % 2 ? cRouge : cBlanc);   // bordures
ruban(DEMI_PISTE, 0.05, () => cAsphalte);                                       // route
ruban(3, 0.08, i => i % 16 < 8 ? cBlanc : null);                                // ligne centrale

// Ligne de départ en damier + portique
const angleDepart = Math.atan2(tangentes[0][1], tangentes[0][0]);
const cvDamier = document.createElement("canvas"); cvDamier.width = 32; cvDamier.height = 128;
const ctxDamier = cvDamier.getContext("2d");
for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) {
  ctxDamier.fillStyle = (i + j) % 2 ? "#fff" : "#111"; ctxDamier.fillRect(i * 8, j * 8, 8, 8);
}
const groupeDepart = new THREE.Group();
const ligne = new THREE.Mesh(new THREE.PlaneGeometry(3.2, DEMI_PISTE * 2 * S), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cvDamier) }));
ligne.rotation.x = -Math.PI / 2; ligne.position.y = 0.1; groupeDepart.add(ligne);
const largPiste = DEMI_PISTE * 2 * S;
const matBlanc = new THREE.MeshLambertMaterial({ color: "#ffffff" });
[-1, 1].forEach(c => {
  const pilier = new THREE.Mesh(new THREE.BoxGeometry(1.1, 8.5, 1.1), matBlanc);
  pilier.position.set(0, 4.25, c * (largPiste / 2 + 1.6)); groupeDepart.add(pilier);
});
const barre = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, largPiste + 4.6), new THREE.MeshLambertMaterial({ color: "#ff3b3b" }));
barre.position.set(0, 8.2, 0); groupeDepart.add(barre);
groupeDepart.position.set((C[0][0] - CENTRE_X) * S, 0, (C[0][1] - CENTRE_Y) * S);
groupeDepart.rotation.y = -angleDepart;
scene.add(groupeDepart);

// Rambardes (juste derrière les bordures)
for (let i = 0; i < M; i += 8) {
  const j = (i + 8) % M, tx = tangentes[i][0], tz = tangentes[i][1], dm = DEMI_PISTE + 26;
  [-1, 1].forEach(cote => {
    const x1 = (C[i][0] - tz * dm * cote - CENTRE_X) * S, z1 = (C[i][1] + tx * dm * cote - CENTRE_Y) * S;
    const x2 = (C[j][0] - tz * dm * cote - CENTRE_X) * S, z2 = (C[j][1] + tx * dm * cote - CENTRE_Y) * S;
    const lg = Math.hypot(x2 - x1, z2 - z1);
    if (lg < 0.2) return;
    const mur = new THREE.Mesh(new THREE.BoxGeometry(lg + 0.1, 1.5, 0.5), new THREE.MeshLambertMaterial({ color: (i / 8) % 2 ? "#e11d48" : "#f8fafc" }));
    mur.position.set((x1 + x2) / 2, 0.75, (z1 + z2) / 2);
    mur.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    scene.add(mur);
  });
}

// Terrain de foot au centre
const cvTerrain = document.createElement("canvas"); cvTerrain.width = 1200; cvTerrain.height = 700;
const ctxT = cvTerrain.getContext("2d");
for (let i = 0; i < 12; i++) { ctxT.fillStyle = i % 2 ? "#3fb04a" : "#47bf53"; ctxT.fillRect(i * 100, 0, 100, 700); }
ctxT.strokeStyle = "#ffffff"; ctxT.lineWidth = 6;
ctxT.strokeRect(20, 20, 1160, 660);
ctxT.beginPath(); ctxT.moveTo(600, 20); ctxT.lineTo(600, 680); ctxT.stroke();
ctxT.beginPath(); ctxT.arc(600, 350, 90, 0, Math.PI * 2); ctxT.stroke();
ctxT.strokeRect(20, 170, 170, 360); ctxT.strokeRect(1010, 170, 170, 360);
ctxT.strokeRect(20, 260, 70, 180); ctxT.strokeRect(1110, 260, 70, 180);
const terrain = new THREE.Mesh(new THREE.PlaneGeometry(120, 70), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cvTerrain) }));
terrain.rotation.x = -Math.PI / 2; terrain.position.y = 0.04; scene.add(terrain);

// ===================== Outils de calcul =====================
function distPiste(x, y) {
  let m = 1e12;
  for (let i = 0; i < M; i++) { const d = (x - C[i][0]) ** 2 + (y - C[i][1]) ** 2; if (d < m) m = d; }
  return Math.sqrt(m);
}
function indexProche(x, y) {
  let best = 0, bd = 1e12;
  for (let i = 0; i < M; i++) { const d = (x - C[i][0]) ** 2 + (y - C[i][1]) ** 2; if (d < bd) { bd = d; best = i; } }
  return best;
}
function majIdx(k) {                          // recherche locale de l'index le plus proche sur la route
  let best = k.idx, bd = 1e12;
  for (let o = -30; o <= 30; o++) {
    const j = (k.idx + o + M) % M, d = (k.x - C[j][0]) ** 2 + (k.y - C[j][1]) ** 2;
    if (d < bd) { bd = d; best = j; }
  }
  k.idx = best; k.dc = Math.sqrt(bd);
}
function progres(k) {
  let i = k.idx;
  if (k.lap === 0 && i > M / 2) i -= M;       // avant la ligne de départ
  return k.lap * M + i;
}
function classement() {
  return [...karts].sort((a, b) => a.fini && b.fini ? a.temps - b.temps : a.fini ? -1 : b.fini ? 1 : progres(b) - progres(a));
}
function fmtChrono(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "--:--.--";
  const min = Math.floor(sec / 60), rem = sec % 60;
  return `${String(min).padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")}`;
}
// Empêche un objet de sortir de la piste : il glisse le long de la rambarde
function garderSurPiste(k, dt) {
  majIdx(k);
  if (k.dc > LIM) {
    const cx = C[k.idx][0], cy = C[k.idx][1], nx = (k.x - cx) / k.dc, ny = (k.y - cy) / k.dc;
    k.x = cx + nx * LIM; k.y = cy + ny * LIM; k.dc = LIM;
    let tx = tangentes[k.idx][0], ty = tangentes[k.idx][1];
    if (Math.cos(k.a) * tx + Math.sin(k.a) * ty < 0) { tx = -tx; ty = -ty; }
    let d = Math.atan2(ty, tx) - k.a; d = Math.atan2(Math.sin(d), Math.cos(d));
    k.a += d * Math.min(1, 6 * dt); k.v *= 0.985;
  }
}

// Arbres décoratifs
for (let i = 0; i < 220; i++) {
  const x = Math.random() * LIMITE_X, y = Math.random() * LIMITE_Y;
  if (distPiste(x, y) < DEMI_PISTE + 50) continue;
  if (Math.abs(x - CENTRE_X) * S < 66 && Math.abs(y - CENTRE_Y) * S < 40) continue;
  const arbre = new THREE.Group();
  const tronc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.6, 8), new THREE.MeshLambertMaterial({ color: "#a0643a" }));
  tronc.position.y = 1.3; arbre.add(tronc);
  const feuil = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.6, 10), new THREE.MeshLambertMaterial({ color: i % 2 ? "#1fa84a" : "#2ecc71" }));
  feuil.position.y = 4.7; arbre.add(feuil);
  const e = 0.85 + Math.random() * 0.9; arbre.scale.set(e, e, e);
  arbre.position.set((x - CENTRE_X) * S, 0, (y - CENTRE_Y) * S); scene.add(arbre);
}

// ===================== Zones sur le circuit (boue, eau, boost) =====================
const cvBoost = document.createElement("canvas"); cvBoost.width = 256; cvBoost.height = 128;
const ctxBoost = cvBoost.getContext("2d");
ctxBoost.fillStyle = "#ff8a00"; ctxBoost.fillRect(0, 0, 256, 128);
ctxBoost.strokeStyle = "#ffffff"; ctxBoost.lineWidth = 8; ctxBoost.strokeRect(4, 4, 248, 120);
ctxBoost.fillStyle = "#fff176";
for (let i = 0; i < 3; i++) {
  const x = 34 + i * 70;
  ctxBoost.beginPath();
  ctxBoost.moveTo(x, 24); ctxBoost.lineTo(x + 40, 64); ctxBoost.lineTo(x, 104);
  ctxBoost.lineTo(x + 24, 104); ctxBoost.lineTo(x + 64, 64); ctxBoost.lineTo(x + 24, 24);
  ctxBoost.closePath(); ctxBoost.fill();
}
const texBoost = new THREE.CanvasTexture(cvBoost);
const zones = ZONES_DEF.map(def => {
  const j = Math.floor(def.f * M) % M, t = tangentes[j];
  const x = C[j][0] - t[1] * def.off, y = C[j][1] + t[0] * def.off;
  const z = { type: def.type, x, y, r: def.r || 0, cos: t[0], sin: t[1], long: 170, larg: 120 };
  const px = (x - CENTRE_X) * S, pz = (y - CENTRE_Y) * S;
  if (def.type === "boost") {
    const gr = new THREE.Group();
    gr.position.set(px, 0.11, pz); gr.rotation.y = -Math.atan2(t[1], t[0]);
    const plan = new THREE.Mesh(new THREE.PlaneGeometry(z.long * S, z.larg * S), new THREE.MeshBasicMaterial({ map: texBoost }));
    plan.rotation.x = -Math.PI / 2; gr.add(plan); scene.add(gr);
  } else {
    const boue = def.type === "boue", rr = z.r * S;
    const disque = new THREE.Mesh(new THREE.CircleGeometry(rr, 32),
      new THREE.MeshLambertMaterial({ color: boue ? "#6b4423" : "#2aa8ff", transparent: !boue, opacity: boue ? 1 : 0.85 }));
    disque.rotation.x = -Math.PI / 2; disque.position.set(px, 0.11, pz); scene.add(disque);
    const bord = new THREE.Mesh(new THREE.RingGeometry(rr * 0.9, rr, 32), new THREE.MeshBasicMaterial({ color: boue ? "#3e2714" : "#e8fbff", side: THREE.DoubleSide }));
    bord.rotation.x = -Math.PI / 2; bord.position.set(px, 0.12, pz); scene.add(bord);
    for (let q = 0; q < 6; q++) {                                  // taches (boue) ou reflets (eau)
      const a = Math.random() * 6.28, d = Math.random() * rr * 0.65;
      const tache = new THREE.Mesh(new THREE.CircleGeometry(0.5 + Math.random() * 1.1, 12), new THREE.MeshBasicMaterial({ color: boue ? "#4a2f17" : "#bfeaff", transparent: true, opacity: 0.7 }));
      tache.rotation.x = -Math.PI / 2; tache.position.set(px + Math.cos(a) * d, 0.13, pz + Math.sin(a) * d); scene.add(tache);
    }
  }
  return z;
});

// ===================== Kart en 3D (un modèle par kart) =====================
function texNum(p) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = p.col; g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#fff"; g.font = "bold 40px Arial"; g.textAlign = "center"; g.fillText(p.num, 32, 48);
  return new THREE.CanvasTexture(c);
}
function creerKart3D(p, kt) {
  const g = new THREE.Group();
  const ajoute = (geo, c, x, y, z, rx, ry, rz) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z); m.rotation.set(rx || 0, ry || 0, rz || 0); g.add(m); return m;
  };
  const B = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const roue = (x, z, r, l) => {
    ajoute(new THREE.CylinderGeometry(r, r, l, 16), "#1b1b1b", x, r, z, Math.PI / 2);
    ajoute(new THREE.CylinderGeometry(r * 0.5, r * 0.5, l + 0.06, 12), "#d7dde2", x, r, z, Math.PI / 2);
  };
  const A = kt.accent;
  let siege, arriere;
  if (kt.forme === "fusee") {                        // long, pointu, avec deux ailerons
    ajoute(B(3.8, 0.6, 1.5), kt.col, 0, 0.8, 0);
    ajoute(new THREE.ConeGeometry(0.75, 2.4, 14), kt.col, 2.9, 0.8, 0, 0, 0, -Math.PI / 2);
    ajoute(B(3.6, 0.05, 0.35), A, 0, 1.13, 0);
    [-0.85, 0.85].forEach(z => ajoute(B(0.9, 1.3, 0.12), A, -1.7, 1.45, z, z > 0 ? 0.25 : -0.25, 0, 0));
    roue(1.5, 0.95, 0.45, 0.4); roue(1.5, -0.95, 0.45, 0.4); roue(-1.4, 1.0, 0.62, 0.55); roue(-1.4, -1.0, 0.62, 0.55);
    siege = 1.1; arriere = 1.9;
  } else if (kt.forme === "drift") {                 // large, bas, énorme aileron
    ajoute(B(3.0, 0.55, 2.4), kt.col, 0, 0.7, 0);
    ajoute(B(1.2, 0.4, 1.8), kt.col, 1.9, 0.6, 0);
    ajoute(B(2.6, 0.12, 0.2), A, 0, 0.45, 1.25); ajoute(B(2.6, 0.12, 0.2), A, 0, 0.45, -1.25);
    ajoute(B(0.55, 0.12, 3.0), A, -1.6, 1.7, 0);
    [-1.4, 1.4].forEach(z => ajoute(B(0.7, 0.8, 0.1), kt.col, -1.6, 1.4, z));
    [-0.7, 0.7].forEach(z => ajoute(B(0.15, 0.9, 0.15), "#222222", -1.5, 1.2, z));
    roue(1.4, 1.1, 0.45, 0.45); roue(1.4, -1.1, 0.45, 0.45); roue(-1.2, 1.3, 0.78, 0.75); roue(-1.2, -1.3, 0.78, 0.75);
    siege = 0.98; arriere = 1.5;
  } else if (kt.forme === "costaud") {               // haut, énormes roues, pare-buffle et arceau
    ajoute(B(3.0, 1.1, 2.1), kt.col, 0, 1.0, 0);
    ajoute(B(1.0, 0.7, 1.9), kt.col, 1.9, 0.8, 0);
    ajoute(B(0.25, 0.9, 2.4), "#222222", 2.55, 0.9, 0);
    ajoute(B(0.25, 0.25, 2.4), "#222222", 2.55, 1.55, 0);
    [-0.6, 0.6].forEach(z => ajoute(new THREE.CylinderGeometry(0.16, 0.16, 1.6, 10), "#9aa3ab", -1.5, 2.0, z));
    [-0.85, 0.85].forEach(z => ajoute(B(0.12, 1.5, 0.12), A, -0.9, 2.3, z));
    ajoute(B(0.12, 0.12, 1.8), A, -0.9, 3.05, 0);
    roue(1.5, 1.25, 0.8, 0.7); roue(1.5, -1.25, 0.8, 0.7); roue(-1.3, 1.25, 0.8, 0.7); roue(-1.3, -1.25, 0.8, 0.7);
    siege = 1.55; arriere = 1.5;
  } else {                                           // classique : équilibré avec aileron
    ajoute(B(3.2, 0.8, 1.9), kt.col, 0, 0.85, 0);
    ajoute(B(1.1, 0.5, 1.4), kt.col, 1.9, 0.7, 0);
    ajoute(B(0.4, 0.3, 2.4), "#222222", 2.5, 0.5, 0);
    ajoute(B(0.5, 0.1, 2.2), A, -1.8, 1.95, 0);
    [-0.8, 0.8].forEach(z => ajoute(B(0.1, 0.6, 0.1), "#222222", -1.7, 1.6, z));
    roue(1.2, 1.1, 0.55, 0.5); roue(1.2, -1.1, 0.55, 0.5); roue(-1.2, 1.1, 0.6, 0.55); roue(-1.2, -1.1, 0.6, 0.55);
    siege = 1.25; arriere = 1.6;
  }
  [-0.45, 0.45].forEach(z => ajoute(B(0.18, 0.18, 0.18), "#222222", -(arriere + 0.1), 0.85, z));   // pots d'échappement
  const ty = siege + 0.55;                                                       // pilote
  ajoute(B(0.9, 1.1, 1.1), p.col, -0.3, ty, 0);                                  // maillot
  [-0.5, 0.5].forEach(z => ajoute(B(1.0, 0.22, 0.22), p.peau, 0.2, ty + 0.1, z)); // bras
  ajoute(new THREE.TorusGeometry(0.32, 0.07, 8, 16), "#111111", 0.75, ty + 0.05, 0, 0, Math.PI / 2, 0);  // volant
  ajoute(new THREE.SphereGeometry(0.5, 14, 14), p.peau, -0.3, ty + 0.95, 0);     // tête
  ajoute(new THREE.SphereGeometry(0.62, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), p.col, -0.3, ty + 1.0, 0);  // casque
  ajoute(B(0.4, 0.22, 0.75), "#14213d", 0.12, ty + 0.98, 0);                     // visière
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: texNum(p) }));
  num.position.set(-0.77, ty, 0); num.rotation.y = -Math.PI / 2; g.add(num);     // numéro dans le dos
  const flamme = ajoute(new THREE.ConeGeometry(0.55, 2.1, 10), "#ffa000", -(arriere + 1.2), 0.85, 0, 0, 0, Math.PI / 2);
  flamme.visible = false; g.userData.flamme = flamme;
  return g;
}

// ===================== Objets de bonus en 3D =====================
function creerBanane3D() {
  const g = new THREE.Group();
  const arc = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.3, 8, 16, Math.PI * 1.15), new THREE.MeshLambertMaterial({ color: "#ffe500", emissive: "#554400" }));
  [0, Math.PI * 1.15].forEach(a => {
    const bout = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 8), new THREE.MeshLambertMaterial({ color: "#5a3a12" }));
    bout.position.set(Math.cos(a) * 0.9, Math.sin(a) * 0.9, 0); arc.add(bout);
  });
  arc.rotation.x = -1.2; arc.position.y = 0.6; g.add(arc);
  return g;
}
function creerMissile3D() {
  const g = new THREE.Group(), rouge = new THREE.MeshLambertMaterial({ color: "#e11d2e" });
  const corps = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 3, 12), rouge); corps.rotation.z = Math.PI / 2; g.add(corps);
  const nez = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 12), new THREE.MeshLambertMaterial({ color: "#ffffff" }));
  nez.rotation.z = -Math.PI / 2; nez.position.x = 2.1; g.add(nez);
  for (let i = 0; i < 4; i++) {
    const aile = new THREE.Group();
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.9, 0.08), new THREE.MeshLambertMaterial({ color: "#ffd60a" }));
    f1.position.set(-1.3, 0.65, 0); aile.add(f1); aile.rotation.x = i * Math.PI / 2; g.add(aile);
  }
  const fl = new THREE.Mesh(new THREE.ConeGeometry(0.4, 1.8, 10), new THREE.MeshBasicMaterial({ color: "#ff9d00" }));
  fl.rotation.z = Math.PI / 2; fl.position.x = -2.4; g.add(fl);
  return g;
}

// Cubes de pouvoir : faces avec « ? », arêtes, coins brillants, ombre au sol
const cvQ = document.createElement("canvas"); cvQ.width = cvQ.height = 128;
const ctxQ = cvQ.getContext("2d");
const degrade = ctxQ.createRadialGradient(64, 64, 10, 64, 64, 90);
degrade.addColorStop(0, "#ffffff"); degrade.addColorStop(1, "#d9e2ff");
ctxQ.fillStyle = degrade; ctxQ.fillRect(0, 0, 128, 128);
ctxQ.strokeStyle = "#b9c6ff"; ctxQ.lineWidth = 10; ctxQ.strokeRect(5, 5, 118, 118);
ctxQ.font = "bold 96px 'Arial Black', Arial"; ctxQ.textAlign = "center"; ctxQ.textBaseline = "middle";
ctxQ.lineJoin = "round"; ctxQ.lineWidth = 14; ctxQ.strokeStyle = "#14206b"; ctxQ.strokeText("?", 64, 70);
ctxQ.fillStyle = "#ffffff"; ctxQ.fillText("?", 64, 70);
const matBoite = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cvQ), emissive: "#222222" });
const matAretes = new THREE.LineBasicMaterial({ color: "#14206b" });
const matCoin = new THREE.MeshLambertMaterial({ color: "#ffd60a", emissive: "#664400" });
const matOmbre = new THREE.MeshBasicMaterial({ color: "#000000", transparent: true, opacity: 0.25 });
function creerBoite3D() {
  const g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.BoxGeometry(2.7, 2.7, 2.7), matBoite));
  g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(2.8, 2.8, 2.8)), matAretes));
  [-1, 1].forEach(a => [-1, 1].forEach(b => [-1, 1].forEach(c => {
    const coin = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 8), matCoin);
    coin.position.set(a * 1.4, b * 1.4, c * 1.4); g.add(coin);
  })));
  return g;
}
const boites = [];
BOITES_F.forEach(fr => {
  const j = Math.floor(fr * M) % M, tx = tangentes[j][0], tz = tangentes[j][1];
  [-65, 0, 65].forEach(off => {
    const x = C[j][0] - tz * off, y = C[j][1] + tx * off;
    const mesh = creerBoite3D(); mesh.position.set((x - CENTRE_X) * S, 2.2, (y - CENTRE_Y) * S); mesh.rotation.x = 0.35; scene.add(mesh);
    const ombre = new THREE.Mesh(new THREE.CircleGeometry(1.5, 16), matOmbre);
    ombre.rotation.x = -Math.PI / 2; ombre.position.set((x - CENTRE_X) * S, 0.13, (y - CENTRE_Y) * S); scene.add(ombre);
    boites.push({ x, y, mesh, ombre, actif: true, retour: 0 });
  });
});

// ===================== Variables du jeu =====================
let etat = "menu", karts = [], balles = [], bananes = [], missiles = [], explosions = [], joueur = null;
let cpt = 0, temps = 0, debutTour = 0, meilleurTour = Infinity;
let resultat = [], dernier = 0, camA = 0, orbite = 0, choixP = 0, choixK = 0, choixDiff = "normal", derAnn = "";
const touches = {};

function nettoyerObjets() {
  balles.forEach(b => scene.remove(b.mesh)); bananes.forEach(b => scene.remove(b.mesh));
  missiles.forEach(m => { scene.remove(m.mesh); scene.remove(m.marque); }); explosions.forEach(e => scene.remove(e.mesh));
  balles = []; bananes = []; missiles = []; explosions = [];
}

// ===================== Clavier =====================
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  touches[k] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === " " && etat === "course" && joueur) utiliserBonus(joueur);
  if (k === "enter" && etat === "fin") demarrer();
  if (k === "escape" && (etat === "course" || etat === "compte")) ecran("ecran-titre");
});
addEventListener("keyup", e => {
  const k = e.key.toLowerCase();
  touches[k] = false;
  if (k === " ") e.preventDefault();
});

// ===================== Menus =====================
const hud = $("hud"), grand = $("grand");
function ecran(id) {
  document.querySelectorAll(".ecran").forEach(e => e.classList.add("cache"));
  if (grand) { grand.textContent = ""; derAnn = ""; }
  if (!id) return;
  const cible = $(id);
  if (cible) cible.classList.remove("cache");
  if (hud) hud.classList.add("cache");
  etat = "menu";
  if (id !== "ecran-fin") { karts.forEach(k => scene.remove(k.mesh)); karts = []; nettoyerObjets(); }
}
document.querySelectorAll("[data-vers]").forEach(b => { b.onclick = () => ecran(b.dataset.vers); });
document.querySelectorAll(".diff-btn").forEach(b => {
  b.onclick = () => {
    choixDiff = b.dataset.diff;
    document.querySelectorAll(".diff-btn").forEach(x => x.classList.toggle("actif", x === b));
  };
});
document.querySelectorAll(".nb-tours").forEach(e => { e.textContent = N_TOURS; });
if ($("b-course")) $("b-course").onclick = () => demarrer();
if ($("b-rejouer")) $("b-rejouer").onclick = () => demarrer();
if ($("b-menu-course")) $("b-menu-course").onclick = () => ecran("ecran-titre");

const creerBarre = (t, v) => `<div class="stat">${t}<div class="barre"><span style="width:${v * 20}%"></span></div></div>`;
const marquer = (g, i) => { if (g) [...g.children].forEach((c, j) => c.classList.toggle("choisi", j === i)); };
const gP = $("grille-persos"), gK = $("grille-karts");
if (gP) PERSOS.forEach((p, i) => {
  const c = document.createElement("div"); c.className = "carte";
  c.innerHTML = `<div class="maillot" style="background-color:${p.col}">${p.num}</div><b>${p.nom}</b>${creerBarre("Vitesse", p.v)}${creerBarre("Virages", p.m)}`;
  c.onclick = () => { choixP = i; marquer(gP, i); };
  gP.appendChild(c);
});
if (gK) KARTS.forEach((k, i) => {
  const c = document.createElement("div"); c.className = "carte";
  c.innerHTML = `<div class="maillot" style="background-color:${k.col}"></div><b>${k.nom}</b><div class="desc">${k.desc}</div>${creerBarre("Vitesse", k.v)}${creerBarre("Virages", k.m)}${creerBarre("Accél.", k.a)}`;
  c.onclick = () => { choixK = i; marquer(gK, i); };
  gK.appendChild(c);
});
marquer(gP, 0); marquer(gK, 0);

function annonce(t) {
  if (!grand || t === derAnn) return;
  derAnn = t; grand.textContent = t;
  grand.classList.remove("pop"); void grand.offsetWidth; grand.classList.add("pop");
}

// ===================== Course =====================
function demarrer() {
  ecran(null);
  karts.forEach(k => scene.remove(k.mesh)); nettoyerObjets();
  const autres = PERSOS.map((_, i) => i).filter(i => i !== choixP).sort(() => Math.random() - 0.5).slice(0, 7);
  autres.splice(6, 0, choixP);                                   // le joueur part 7e sur la grille
  const t0 = tangentes[0], a0 = Math.atan2(t0[1], t0[0]);
  karts = autres.map((idx, slot) => {
    const p = PERSOS[idx], humain = idx === choixP;
    const kt = humain ? KARTS[choixK] : KARTS[Math.floor(Math.random() * KARTS.length)];
    const arriere = 60 + Math.floor(slot / 2) * 52, cote = slot % 2 ? 42 : -42;
    const x = C[0][0] - t0[0] * arriere - t0[1] * cote, y = C[0][1] - t0[1] * arriere + t0[0] * cote;
    const mesh = creerKart3D(p, kt); scene.add(mesh);
    return { p, kt, mesh, x, y, a: a0, v: 0, idx: indexProche(x, y), dc: 0, cp: 1, lap: 0, item: null, boost: 0, stun: 0,
             humain, fini: false, temps: 0, delai: 2, offsetIA: (Math.random() * 2 - 1) * 40, timerOffset: 1.5 + Math.random() * 2.5,
             fa: 0.92 + Math.random() * 0.08 };
  });
  joueur = karts.find(k => k.humain);
  boites.forEach(b => { b.actif = true; b.retour = 0; });
  temps = 0; debutTour = 0; meilleurTour = Infinity; cpt = 4; camA = a0; etat = "compte";
  if (hud) hud.classList.remove("cache");
}

function adversaireDans(k, sens, dmax) {                         // sens : 1 = devant, -1 = derrière
  const fx = Math.cos(k.a), fy = Math.sin(k.a);
  return karts.some(o => {
    if (o === k || o.stun > 0) return false;
    const dx = o.x - k.x, dy = o.y - k.y, dist = Math.hypot(dx, dy);
    if (dist < 18 || dist > dmax) return false;
    return sens * (dx * fx + dy * fy) / dist > 0.88;
  });
}
function tirerBonus(k) {                                         // le missile n'arrive jamais au premier
  const r = classement().indexOf(k);
  const poids = [["turbo", 3], ["ballon", 3], ["banane", 3], ["missile", r === 0 ? 0 : 1 + r * 0.7]];
  let x = Math.random() * poids.reduce((s, p) => s + p[1], 0);
  for (const p of poids) { x -= p[1]; if (x <= 0) return p[0]; }
  return "turbo";
}
function utiliserBonus(k) {
  if (!k.item) return;
  if (k.item === "turbo") k.boost = 1.65;
  else if (k.item === "ballon") {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 14), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#1f4f2b" }));
    scene.add(mesh);
    balles.push({ x: k.x + Math.cos(k.a) * 28, y: k.y + Math.sin(k.a) * 28, vx: Math.cos(k.a) * 560, vy: Math.sin(k.a) * 560,
                  rebonds: 4, vie: 4.5, age: 0, idx: k.idx, a: k.a, v: 0, de: k, mesh });
  } else if (k.item === "banane") {                              // posée derrière le kart
    const mesh = creerBanane3D(); scene.add(mesh);
    bananes.push({ x: k.x - Math.cos(k.a) * 36, y: k.y - Math.sin(k.a) * 36, age: 0, actif: true, de: k, mesh });
  } else if (k.item === "missile") {                             // vise le premier de la course
    const cible = classement()[0];
    if (cible === k) { k.item = "ballon"; utiliserBonus(k); return; }
    const mesh = creerMissile3D(); scene.add(mesh);
    const marque = new THREE.Mesh(new THREE.RingGeometry(2.2, 2.9, 24), new THREE.MeshBasicMaterial({ color: "#ff2d2d", side: THREE.DoubleSide, transparent: true, opacity: 0.85 }));
    marque.rotation.x = -Math.PI / 2; scene.add(marque);
    missiles.push({ x: k.x, y: k.y, a: k.a, age: 0, alt: 1, altPrec: 1, vie: 9, cible, de: k, mesh, marque });
  }
  k.item = null;
}

function majKart(k, dt) {
  const cfg = DIFFICULTES[choixDiff];
  let ac = 0, dir = 0;
  if (k.humain) {
    ac = (touches.arrowup || touches.z || touches.w) ? 1 : (touches.arrowdown || touches.s) ? -1 : 0;
    dir = ((touches.arrowright || touches.d) ? 1 : 0) - ((touches.arrowleft || touches.q || touches.a) ? 1 : 0);
  } else {                                                       // pilotage automatique le long de la route
    k.timerOffset -= dt;
    if (k.timerOffset <= 0) { k.offsetIA = (Math.random() * 2 - 1) * DEMI_PISTE * 0.5; k.timerOffset = 1.2 + Math.random() * 2.4; }
    const j = (k.idx + 14 + Math.floor(Math.max(0, k.v) / 30)) % M, t = tangentes[j];
    const tx = C[j][0] - t[1] * k.offsetIA, ty = C[j][1] + t[0] * k.offsetIA;
    let d = Math.atan2(ty - k.y, tx - k.x) - k.a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    dir = clamp(d * cfg.virageIA, -1, 1);
    ac = Math.abs(d) > 1.05 ? 0.35 : 1;
    k.delai -= dt;
    if (k.item && k.delai <= 0) {
      const it = k.item;
      if (it === "turbo" || it === "missile" || (it === "ballon" && adversaireDans(k, 1, 320)) ||
          (it === "banane" && adversaireDans(k, -1, 260)) || k.delai < -2) utiliserBonus(k);
    }
  }
  if (k.stun > 0) { k.stun -= dt; ac = 0; dir = 0; k.a += 10 * dt; k.v -= k.v * 3 * dt; }

  // Effets des zones : boue (très lent), eau (lent et glissant), boost (accélération)
  let facteurZone = 1, adherence = 1;
  zones.forEach(z => {
    if (z.type === "boost") {
      const dx = k.x - z.x, dy = k.y - z.y;
      const along = dx * z.cos + dy * z.sin, across = -dx * z.sin + dy * z.cos;
      if (Math.abs(along) < z.long / 2 && Math.abs(across) < z.larg / 2) {
        if (k.boost < 0.3) k.v += 140;
        k.boost = Math.max(k.boost, 0.9);
      }
    } else if (Math.hypot(k.x - z.x, k.y - z.y) < z.r) {
      if (z.type === "boue") facteurZone = Math.min(facteurZone, 0.45);
      else { facteurZone = Math.min(facteurZone, 0.62); adherence = 0.55; }
    }
  });

  const multIA = k.humain ? 1 : k.fa * cfg.vitesseIA;
  const vmax = VITESSE_BASE * (0.9 + 0.05 * k.p.v) * f(k.kt.v) * multIA * facteurZone * (k.boost > 0 ? 1.58 : 1);
  if (k.boost > 0) k.boost -= dt;
  if (ac > 0) k.v += 190 * f(k.kt.a) * dt; else if (ac < 0) k.v -= 260 * dt; else k.v -= k.v * 1.2 * dt;
  if (k.v > vmax) k.v -= (k.v - vmax) * 5 * dt;
  if (k.v < -60) k.v = -60;
  k.a += dir * adherence * 2.75 * (0.8 + 0.1 * k.p.m) * f(k.kt.m) * dt * clamp(k.v / 100, -1, 1);
  k.x = clamp(k.x + Math.cos(k.a) * k.v * dt, 20, LIMITE_X - 20);
  k.y = clamp(k.y + Math.sin(k.a) * k.v * dt, 20, LIMITE_Y - 20);

  garderSurPiste(k, dt);
  // Points de contrôle dans l'ordre : le point 0 est la ligne d'arrivée
  const ci = Math.round(k.cp * M / NB_CP) % M, dcp = (k.idx - ci + M) % M;
  if (dcp < (M / NB_CP) * 0.6) {
    k.cp = (k.cp + 1) % NB_CP;
    if (k.cp === 1) {                                            // ligne franchie après tous les points : tour validé
      k.lap++;
      if (k.humain) {
        const duree = temps - debutTour;
        if (duree < meilleurTour) meilleurTour = duree;
        debutTour = temps;
      }
      if (k.lap >= N_TOURS && !k.fini) { k.fini = true; k.temps = temps; }
    }
  }
  boites.forEach(b => {
    if (b.actif && !k.item && Math.hypot(k.x - b.x, k.y - b.y) < 36) {
      k.item = tirerBonus(k);
      k.delai = cfg.tirDelai * (0.75 + Math.random() * 0.5);
      b.actif = false; b.retour = 4.5;
    }
  });
}

function maj(dt) {
  const cfg = DIFFICULTES[choixDiff];
  if (etat === "compte") { cpt -= dt; annonce(cpt > 3 ? "3" : cpt > 2 ? "2" : "1"); if (cpt <= 1) { etat = "course"; debutTour = 0; } }
  if (etat !== "course") return;
  temps += dt;
  annonce(temps < 1 ? "GO !" : "");
  karts.forEach(k => majKart(k, dt));
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 24 && d > 0) {
      const p = ((24 - d) / 2) * cfg.poussee, nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
      a.x += nx * p; a.y += ny * p; b.x -= nx * p; b.y -= ny * p;
    }
  }
  karts.forEach(k => garderSurPiste(k, dt));                    // les bousculades ne font jamais traverser la rambarde
  boites.forEach(b => { if (!b.actif && (b.retour -= dt) <= 0) b.actif = true; });

  balles.forEach(b => {                                          // ballon rebondissant sur les rambardes
    b.x += b.vx * dt; b.y += b.vy * dt; b.vie -= dt; b.age += dt;
    majIdx(b);
    if (b.dc > LIM) {
      if (b.rebonds > 0) {
        const cx = C[b.idx][0], cy = C[b.idx][1], nx = (b.x - cx) / b.dc, ny = (b.y - cy) / b.dc;
        const dot = b.vx * nx + b.vy * ny;
        if (dot > 0) { b.vx -= 2 * dot * nx; b.vy -= 2 * dot * ny; b.rebonds--; }
        b.x = cx + nx * LIM; b.y = cy + ny * LIM;
      } else b.vie = 0;
    }
    karts.forEach(k => {
      if ((k !== b.de || b.age > 0.6) && b.vie > 0 && Math.hypot(k.x - b.x, k.y - b.y) < 22) { k.stun = 1.25; b.vie = 0; }
    });
    if (b.vie <= 0) scene.remove(b.mesh);
  });
  balles = balles.filter(b => b.vie > 0);

  bananes.forEach(b => {                                         // la banane fait déraper le premier kart qui la touche
    b.age += dt;
    karts.forEach(k => {
      if (b.actif && (k !== b.de || b.age > 1) && Math.hypot(k.x - b.x, k.y - b.y) < 26) { k.stun = 1.0; k.v *= 0.3; b.actif = false; }
    });
    if (!b.actif) scene.remove(b.mesh);
  });
  bananes = bananes.filter(b => b.actif);

  missiles.forEach(m => {                                        // missile : monte, puis fonce sur la cible et s'abat dessus
    m.age += dt; m.vie -= dt;
    const c = m.cible, dx = c.x - m.x, dy = c.y - m.y, dist = Math.hypot(dx, dy);
    if (m.age > 0.6) {
      let d = Math.atan2(dy, dx) - m.a; d = Math.atan2(Math.sin(d), Math.cos(d));
      m.a += clamp(d, -5 * dt, 5 * dt);
    }
    m.x += Math.cos(m.a) * 600 * dt; m.y += Math.sin(m.a) * 600 * dt;
    m.altPrec = m.alt;
    m.alt = m.age < 0.6 ? 1 + (m.age / 0.6) * 8 : 1.2 + 7.8 * clamp((dist - 26) / 134, 0, 1);
    if (m.age > 0.6 && dist < 28) {
      c.stun = 1.8; c.v *= 0.2; m.vie = 0;
      const ex = new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), new THREE.MeshBasicMaterial({ color: "#ff8a00", transparent: true, opacity: 0.9 }));
      ex.position.set((c.x - CENTRE_X) * S, 1.5, (c.y - CENTRE_Y) * S); scene.add(ex);
      explosions.push({ mesh: ex, t: 0 });
    }
    if (m.vie <= 0) { scene.remove(m.mesh); scene.remove(m.marque); }
  });
  missiles = missiles.filter(m => m.vie > 0);
  explosions.forEach(e => {
    e.t += dt; e.mesh.scale.setScalar(1 + e.t * 12); e.mesh.material.opacity = Math.max(0, 0.9 - e.t * 1.8);
    if (e.t > 0.5) scene.remove(e.mesh);
  });
  explosions = explosions.filter(e => e.t <= 0.5);

  if (joueur && joueur.fini) {
    resultat = classement(); nettoyerObjets();
    if ($("resume-chronos")) $("resume-chronos").textContent = `Total : ${fmtChrono(joueur.temps)} • Meilleur tour : ${fmtChrono(meilleurTour)} • IA : ${choixDiff}`;
    if ($("classement-fin")) $("classement-fin").innerHTML = resultat.map(k =>
      `<li class="${k.humain ? "moi" : ""}"><span class="pastille" style="background-color:${k.p.col}">${k.p.num}</span>${k.p.nom}</li>`).join("");
    ecran("ecran-fin"); etat = "fin";
  }
}

// ===================== Affichage =====================
function majScene(dt) {
  karts.forEach(k => {
    k.mesh.position.set((k.x - CENTRE_X) * S, 0, (k.y - CENTRE_Y) * S);
    k.mesh.rotation.y = -k.a;
    const fl = k.mesh.userData.flamme;
    fl.visible = k.boost > 0; fl.scale.y = 0.8 + Math.random() * 0.5;
  });
  balles.forEach(b => { b.mesh.position.set((b.x - CENTRE_X) * S, 1.05, (b.y - CENTRE_Y) * S); b.mesh.rotation.y += dt * 12; });
  bananes.forEach(b => { b.mesh.position.set((b.x - CENTRE_X) * S, 0, (b.y - CENTRE_Y) * S); b.mesh.rotation.y += dt * 1.5; });
  missiles.forEach(m => {
    m.mesh.position.set((m.x - CENTRE_X) * S, m.alt, (m.y - CENTRE_Y) * S);
    m.mesh.rotation.set(0, -m.a, Math.atan2((m.alt - m.altPrec) / Math.max(dt, 0.001), 600 * S));
    m.marque.position.set((m.cible.x - CENTRE_X) * S, 0.14, (m.cible.y - CENTRE_Y) * S);
    m.marque.scale.setScalar(1 + 0.25 * Math.sin(performance.now() / 80));
  });
  const maintenant = performance.now() / 1000;
  matBoite.color.setHSL((maintenant / 3) % 1, 0.9, 0.62);
  boites.forEach(b => {
    b.mesh.visible = b.actif; b.ombre.visible = b.actif;
    b.mesh.rotation.y += dt * 1.6;
    b.mesh.position.y = 2.2 + Math.sin(maintenant * 2 + b.x) * 0.3;
  });
}
function suivreCamera(dt, k) {
  if (!k) return;
  if (k.stun <= 0) { let d = k.a - camA; d = Math.atan2(Math.sin(d), Math.cos(d)); camA += d * Math.min(1, 6 * dt); }
  const fx = Math.cos(camA), fz = Math.sin(camA), px = (k.x - CENTRE_X) * S, pz = (k.y - CENTRE_Y) * S;
  cam.position.set(px - fx * 12.5, 6.4, pz - fz * 12.5);
  cam.lookAt(px + fx * 6.5, 1.2, pz + fz * 6.5);
  cam.fov += ((k.boost > 0 ? 84 : 66) - cam.fov) * Math.min(1, 5 * dt);
  cam.updateProjectionMatrix();
}
const slot = $("slotBonus"), infoTour = $("infoTour"), infoRang = $("infoRang"), miniEl = $("mini"), elAlerte = $("alerte");
const mc = miniEl ? miniEl.getContext("2d") : null;
const chronoTotal = $("chronoTotal"), chronoTour = $("chronoTour"), chronoBest = $("chronoBest");
function majHUD() {
  if (!joueur) return;
  const n = classement().indexOf(joueur) + 1;
  if (slot) {
    const it = ITEMS[joueur.item];
    slot.innerHTML = it ? `${it[0]}<small>${it[1]}</small>` : `—<small>AUCUN</small>`;
  }
  if (elAlerte) elAlerte.classList.toggle("cache", !missiles.some(m => m.cible === joueur));
  if (infoTour) infoTour.textContent = `TOUR ${Math.min(joueur.lap + 1, N_TOURS)} / ${N_TOURS}`;
  if (chronoTotal) chronoTotal.textContent = `Total : ${fmtChrono(temps)}`;
  if (chronoTour) chronoTour.textContent = `Tour : ${fmtChrono(temps - debutTour)}`;
  if (chronoBest) chronoBest.textContent = `Meilleur : ${fmtChrono(meilleurTour)}`;
  if (infoRang) infoRang.innerHTML = `${n}<small>${n === 1 ? "er" : "e"}/${karts.length}</small>`;
  if (mc) {
    const e = Math.min(170 / LIMITE_X, 106 / LIMITE_Y), ox = 85 - CENTRE_X * e, oy = 53 - CENTRE_Y * e;
    mc.clearRect(0, 0, 170, 106); mc.lineWidth = 7; mc.lineJoin = "round"; mc.strokeStyle = "rgba(255,255,255,.85)";
    mc.beginPath(); C.forEach((p, i) => i ? mc.lineTo(p[0] * e + ox, p[1] * e + oy) : mc.moveTo(p[0] * e + ox, p[1] * e + oy)); mc.closePath(); mc.stroke();
    zones.forEach(z => {
      mc.fillStyle = z.type === "boost" ? "#ff8a00" : z.type === "boue" ? "#6b4423" : "#2aa8ff";
      mc.fillRect(z.x * e + ox - 2.5, z.y * e + oy - 2.5, 5, 5);
    });
    karts.forEach(q => {
      mc.fillStyle = q.p.col; mc.strokeStyle = "#fff"; mc.lineWidth = q.humain ? 3 : 1;
      mc.beginPath(); mc.arc(q.x * e + ox, q.y * e + oy, q.humain ? 5 : 3.5, 0, 7); mc.fill(); mc.stroke();
    });
  }
}

function boucle(t) {
  const dt = Math.min(0.05, (t - dernier) / 1000 || 0);
  dernier = t;
  maj(dt);
  if (etat === "menu" || etat === "fin") {                       // caméra qui tourne autour du circuit
    orbite += dt * 0.14; cam.fov = 55; cam.updateProjectionMatrix();
    cam.position.set(Math.cos(orbite) * 300, 170, Math.sin(orbite) * 300); cam.lookAt(0, 0, 0);
  } else { majScene(dt); suivreCamera(dt, joueur); majHUD(); }
  rendu.render(scene, cam);
  requestAnimationFrame(boucle);
}
ecran("ecran-titre");
requestAnimationFrame(boucle);
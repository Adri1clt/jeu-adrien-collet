// ===================== Réglages faciles à modifier =====================
const S = 0.078, W = 960, H = 600;
const CENTRE_X = 700, CENTRE_Y = 460;
const N_TOURS = 8;
const VITESSE_BASE = 225;

const DIFFICULTES = {
  facile:    { vitesseIA: 0.84, virageIA: 1.7,  tirDelai: 4.5, poussee: 0.85 },
  normal:    { vitesseIA: 0.96, virageIA: 2.15, tirDelai: 2.8, poussee: 1.0  },
  difficile: { vitesseIA: 1.08, virageIA: 2.6,  tirDelai: 1.6, poussee: 1.2  }
};

// Circuit anneau large, long et très lisible (style stade / Mario Kart)
const P = [
  [240, 120], [700, 110], [1140, 140], [1280, 310], [1180, 520],
  [920, 520], [790, 390], [630, 440], [670, 690], [990, 760],
  [620, 810], [220, 770], [110, 580], [130, 310]
];
const N = P.length;
const DEMI_PISTE = 72;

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
  { nom: "Le Classique", col: "#ff3b3b", v: 3, m: 3, a: 3 },
  { nom: "La Fusée",     col: "#ffd60a", v: 5, m: 2, a: 2 },
  { nom: "Le Drifteur",  col: "#00c2e0", v: 2, m: 5, a: 3 },
  { nom: "Le Costaud",   col: "#a24bff", v: 3, m: 2, a: 5 }
];
const f = x => 0.85 + 0.05 * x;

// ===================== Scène 3D =====================
const rendu = new THREE.WebGLRenderer({ antialias: true });
rendu.setSize(W, H);
(document.getElementById("scene") || document.getElementById("jeu")).appendChild(rendu.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color("#7fd4ff");
scene.fog = new THREE.Fog("#7fd4ff", 110, 320);

const cam = new THREE.PerspectiveCamera(65, W / H, 0.5, 500);
scene.add(new THREE.HemisphereLight("#ffffff", "#7cd36b", 0.95));
const soleil = new THREE.DirectionalLight("#fff3cf", 0.65);
soleil.position.set(35, 70, 25);
scene.add(soleil);

// Herbe en damier
const ch = document.createElement("canvas"); ch.width = ch.height = 64;
const g2 = ch.getContext("2d");
g2.fillStyle = "#5fd35f"; g2.fillRect(0, 0, 64, 64);
g2.fillStyle = "#4cc24c"; g2.fillRect(0, 0, 32, 32); g2.fillRect(32, 32, 32, 32);
const texHerbe = new THREE.CanvasTexture(ch);
texHerbe.wrapS = texHerbe.wrapT = THREE.RepeatWrapping; texHerbe.repeat.set(60, 60);
const herbe = new THREE.Mesh(new THREE.PlaneGeometry(580, 580), new THREE.MeshLambertMaterial({ map: texHerbe }));
herbe.rotation.x = -Math.PI / 2; scene.add(herbe);

// Courbe du circuit
const courbe = new THREE.CatmullRomCurve3(
  P.map(p => new THREE.Vector3(p[0], 0, p[1])),
  true,
  "catmullrom",
  0.45
);
const ECH = 720;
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
    const [tx, tz] = tangentes[i];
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

const cB = new THREE.Color("#ffffff"), cR = new THREE.Color("#ff2d2d"), cA = new THREE.Color("#47587d");
ruban(DEMI_PISTE + 12, 0.03, i => Math.floor(i / 10) % 2 ? cR : cB);
ruban(DEMI_PISTE, 0.05, () => cA);
ruban(3, 0.08, i => i % 18 < 9 ? cB : null);

// Ligne de départ + arche
const cd = document.createElement("canvas"); cd.width = 32; cd.height = 128;
const d2 = cd.getContext("2d");
for (let i = 0; i < 4; i++) for (let j = 0; j < 16; j++) {
  d2.fillStyle = (i + j) % 2 ? "#fff" : "#111";
  d2.fillRect(i * 8, j * 8, 8, 8);
}
const angleDepart = Math.atan2(tangentes[0][1], tangentes[0][0]);
const ligne = new THREE.Mesh(
  new THREE.PlaneGeometry(3.2, DEMI_PISTE * 2 * S),
  new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cd) })
);
ligne.rotation.x = -Math.PI / 2;
ligne.rotation.z = -angleDepart;
ligne.position.set((C[0][0] - CENTRE_X) * S, 0.1, (C[0][1] - CENTRE_Y) * S);
scene.add(ligne);

const portique = new THREE.Group();
const larg = DEMI_PISTE * 2 * S;
const pilierGeo = new THREE.BoxGeometry(1.1, 8.5, 1.1);
const pilierMat = new THREE.MeshLambertMaterial({ color: "#ffffff" });
const p1 = new THREE.Mesh(pilierGeo, pilierMat); p1.position.set(0, 4.25, -larg / 2);
const p2 = new THREE.Mesh(pilierGeo, pilierMat); p2.position.set(0, 4.25, larg / 2);
const barrePortique = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.6, larg + 1.4), new THREE.MeshLambertMaterial({ color: "#ff3b3b" }));
barrePortique.position.set(0, 8.2, 0);
portique.add(p1, p2, barrePortique);
portique.position.set((C[0][0] - CENTRE_X) * S, 0, (C[0][1] - CENTRE_Y) * S);
portique.rotation.y = -angleDepart;
scene.add(portique);

// Rambardes continues
for (let i = 0; i < M; i += 6) {
  const j = (i + 6) % M;
  const [tx, tz] = tangentes[i];
  const distMur = DEMI_PISTE + 14;
  [-1, 1].forEach(cote => {
    const x1 = (C[i][0] - tz * distMur * cote - CENTRE_X) * S;
    const z1 = (C[i][1] + tx * distMur * cote - CENTRE_Y) * S;
    const x2 = (C[j][0] - tz * distMur * cote - CENTRE_X) * S;
    const z2 = (C[j][1] + tx * distMur * cote - CENTRE_Y) * S;
    const segLen = Math.hypot(x2 - x1, z2 - z1);
    if (segLen < 0.2) return;
    const mur = new THREE.Mesh(
      new THREE.BoxGeometry(segLen, 1.3, 0.5),
      new THREE.MeshLambertMaterial({ color: (i / 6) % 2 ? "#e11d48" : "#f8fafc" })
    );
    mur.position.set((x1 + x2) / 2, 0.65, (z1 + z2) / 2);
    mur.rotation.y = -Math.atan2(z2 - z1, x2 - x1);
    scene.add(mur);
  });
}

// Rond central de foot
const rond = new THREE.Mesh(
  new THREE.RingGeometry(8.5, 9.2, 48),
  new THREE.MeshBasicMaterial({ color: "#ffffff", side: THREE.DoubleSide })
);
rond.rotation.x = -Math.PI / 2; rond.position.y = 0.06;
scene.add(rond);

// ===================== Outils de calcul =====================
function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function plusProchePiste(x, y) {
  let bestIdx = 0, bestDist = 1e9;
  for (let i = 0; i < M; i++) {
    const d = Math.hypot(x - C[i][0], y - C[i][1]);
    if (d < bestDist) { bestDist = d; bestIdx = i; }
  }
  return { idx: bestIdx, dist: bestDist };
}
function distPiste(x, y) {
  let m = 1e9;
  for (let i = 0; i < M; i++) m = Math.min(m, distSeg(x, y, C[i], C[(i + 1) % M]));
  return m;
}
function progres(k) {
  const w = k.wp === 0 ? N : k.wp;
  return k.lap * N + w - Math.hypot(k.x - P[k.wp][0], k.y - P[k.wp][1]) / 750;
}
function classement() {
  return [...karts].sort((a, b) => a.fini && b.fini ? a.temps - b.temps : a.fini ? -1 : b.fini ? 1 : progres(b) - progres(a));
}
function fmtChrono(sec) {
  if (!Number.isFinite(sec) || sec < 0) return "--:--.--";
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${String(min).padStart(2, "0")}:${rem.toFixed(2).padStart(5, "0")}`;
}

// Arbres décoratifs
for (let i = 0; i < 110; i++) {
  const x = Math.random() * 1420, y = Math.random() * 920;
  if (distPiste(x, y) < DEMI_PISTE + 34) continue;
  const arbre = new THREE.Group();
  const tronc = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.6, 2.6, 8), new THREE.MeshLambertMaterial({ color: "#a0643a" }));
  tronc.position.y = 1.3; arbre.add(tronc);
  const feuil = new THREE.Mesh(new THREE.ConeGeometry(2.1, 4.6, 10), new THREE.MeshLambertMaterial({ color: i % 2 ? "#1fa84a" : "#2ecc71" }));
  feuil.position.y = 4.7; arbre.add(feuil);
  const e = 0.85 + Math.random() * 0.9; arbre.scale.set(e, e, e);
  arbre.position.set((x - CENTRE_X) * S, 0, (y - CENTRE_Y) * S); scene.add(arbre);
}

// ===================== Kart en 3D =====================
function texNum(p) {
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = p.col; g.fillRect(0, 0, 64, 64);
  g.fillStyle = "#fff"; g.font = "bold 40px Arial"; g.textAlign = "center"; g.fillText(p.num, 32, 48);
  return new THREE.CanvasTexture(c);
}
function creerKart3D(p, kt) {
  const g = new THREE.Group();
  const ajoute = (geo, c, x, y, z) => {
    const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color: c }));
    m.position.set(x, y, z); g.add(m); return m;
  };
  ajoute(new THREE.BoxGeometry(3.2, 0.8, 1.9), kt.col, 0, 0.85, 0);
  ajoute(new THREE.BoxGeometry(1.1, 0.5, 1.4), kt.col, 1.9, 0.7, 0);
  ajoute(new THREE.BoxGeometry(0.4, 0.3, 2.4), "#222222", 2.5, 0.5, 0);
  [[1.2, 1.1], [1.2, -1.1], [-1.2, 1.1], [-1.2, -1.1]].forEach(r => {
    const w = ajoute(new THREE.CylinderGeometry(0.55, 0.55, 0.5, 14), "#222222", r[0], 0.55, r[1]);
    w.rotation.x = Math.PI / 2;
  });
  ajoute(new THREE.BoxGeometry(0.9, 1.1, 1.1), p.col, -0.3, 1.75, 0);
  ajoute(new THREE.SphereGeometry(0.55, 14, 14), p.peau, -0.3, 2.6, 0);
  const cheveux = ajoute(new THREE.SphereGeometry(0.58, 14, 14), "#2b1b10", -0.4, 2.8, 0);
  cheveux.scale.y = 0.55;
  const num = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.9), new THREE.MeshBasicMaterial({ map: texNum(p) }));
  num.position.set(-0.77, 1.75, 0); num.rotation.y = -Math.PI / 2; g.add(num);
  const flamme = ajoute(new THREE.ConeGeometry(0.55, 2.1, 10), "#ff9d00", -2.55, 0.85, 0);
  flamme.rotation.z = Math.PI / 2; flamme.visible = false; g.userData.flamme = flamme;
  return g;
}

// Boîtes à bonus
const boites = [0, 2, 4, 6, 8, 10, 12].map(i => {
  const nxt = P[(i + 1) % N];
  const x = (P[i][0] + nxt[0]) / 2, y = (P[i][1] + nxt[1]) / 2;
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.6, 2.6), new THREE.MeshLambertMaterial({ color: "#ffe14d", emissive: "#553300" }));
  mesh.position.set((x - CENTRE_X) * S, 1.9, (y - CENTRE_Y) * S); scene.add(mesh);
  return { x, y, mesh, actif: true, retour: 0 };
});

// ===================== Variables du jeu =====================
let etat = "menu", karts = [], balles = [], joueur = null;
let cpt = 0, temps = 0, debutTour = 0, meilleurTour = Infinity;
let resultat = [], dernier = 0, camA = 0, orbite = 0, choixP = 0, choixK = 0, choixDiff = "normal", derAnn = "";
const touches = {};

// ===================== Clavier =====================
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  touches[k] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === " " && etat === "course" && joueur) utiliserBonus(joueur);
  if (k === "enter" && etat === "fin") demarrer();
});
addEventListener("keyup", e => { touches[e.key.toLowerCase()] = false; });

// ===================== Menus =====================
const hud = document.getElementById("hud"), grand = document.getElementById("grand");
function ecran(id) {
  document.querySelectorAll(".ecran").forEach(e => e.classList.add("cache"));
  if (grand) { grand.textContent = ""; derAnn = ""; }
  if (!id) return;
  const cible = document.getElementById(id);
  if (cible) cible.classList.remove("cache");
  if (hud) hud.classList.add("cache");
  etat = "menu";
  if (id !== "ecran-fin") {
    karts.forEach(k => scene.remove(k.mesh)); karts = [];
    balles.forEach(b => scene.remove(b.mesh)); balles = [];
  }
}
document.querySelectorAll("[data-vers]").forEach(b => { b.onclick = () => ecran(b.dataset.vers); });
document.querySelectorAll(".diff-btn").forEach(b => {
  b.onclick = () => {
    choixDiff = b.dataset.diff;
    document.querySelectorAll(".diff-btn").forEach(x => x.classList.toggle("actif", x === b));
  };
});
const bCourse = document.getElementById("b-course");
const bRejouer = document.getElementById("b-rejouer");
if (bCourse) bCourse.onclick = () => demarrer();
if (bRejouer) bRejouer.onclick = () => demarrer();

function creerBarre(t, v) {
  return `<div class="stat">${t}<div class="barre"><span style="width:${v * 20}%"></span></div></div>`;
}
const marquer = (g, i) => { if (g) [...g.children].forEach((c, j) => c.classList.toggle("choisi", j === i)); };
const gP = document.getElementById("grille-persos"), gK = document.getElementById("grille-karts");
if (gP) {
  PERSOS.forEach((p, i) => {
    const c = document.createElement("div"); c.className = "carte";
    c.innerHTML = `<div class="maillot" style="background:${p.col}">${p.num}</div><b>${p.nom}</b>${creerBarre("Vitesse", p.v)}${creerBarre("Virages", p.m)}`;
    c.onclick = () => { choixP = i; marquer(gP, i); };
    gP.appendChild(c);
  });
}
if (gK) {
  KARTS.forEach((k, i) => {
    const c = document.createElement("div"); c.className = "carte";
    c.innerHTML = `<div class="maillot" style="background:${k.col}"></div><b>${k.nom}</b>${creerBarre("Vitesse", k.v)}${creerBarre("Virages", k.m)}${creerBarre("Accélération", k.a)}`;
    c.onclick = () => { choixK = i; marquer(gK, i); };
    gK.appendChild(c);
  });
}
marquer(gP, 0); marquer(gK, 0);

function annonce(t) {
  if (!grand || t === derAnn) return;
  derAnn = t; grand.textContent = t;
  grand.classList.remove("pop"); void grand.offsetWidth; grand.classList.add("pop");
}

// ===================== Course =====================
function demarrer() {
  ecran(null);
  karts.forEach(k => scene.remove(k.mesh)); balles.forEach(b => scene.remove(b.mesh));
  const autres = PERSOS.map((_, i) => i).filter(i => i !== choixP).sort(() => Math.random() - 0.5).slice(0, 7);
  autres.splice(6, 0, choixP);
  karts = autres.map((idx, slot) => {
    const p = PERSOS[idx], humain = idx === choixP;
    const kt = humain ? KARTS[choixK] : KARTS[Math.floor(Math.random() * KARTS.length)];
    const x = 440 - Math.floor(slot / 2) * 38;
    const yc = 115 + (470 - x) * 0.02;
    const mesh = creerKart3D(p, kt); scene.add(mesh);
    return {
      p, kt, mesh, x, y: yc + (slot % 2 ? 22 : -22), a: 0, v: 0, wp: 1, lap: 0,
      item: null, boost: 0, stun: 0, humain, fini: false, temps: 0,
      delai: 2, offsetIA: (Math.random() * 2 - 1) * 32, timerOffset: 1.5 + Math.random() * 2.5,
      fa: 0.92 + Math.random() * 0.08
    };
  });
  joueur = karts.find(k => k.humain);
  boites.forEach(b => { b.actif = true; b.retour = 0; });
  balles = []; temps = 0; debutTour = 0; meilleurTour = Infinity; cpt = 4; camA = 0; etat = "compte";
  if (hud) hud.classList.remove("cache");
}

function cibleIA(k) {
  const t = P[k.wp];
  const prev = P[(k.wp + N - 1) % N];
  const dx = t[0] - prev[0], dy = t[1] - prev[1], l = Math.hypot(dx, dy) || 1;
  const nx = -dy / l, ny = dx / l;
  return [t[0] + nx * k.offsetIA, t[1] + ny * k.offsetIA];
}

function adversaireDevant(k) {
  const fx = Math.cos(k.a), fy = Math.sin(k.a);
  return karts.some(o => {
    if (o === k || o.stun > 0) return false;
    const dx = o.x - k.x, dy = o.y - k.y, dist = Math.hypot(dx, dy);
    if (dist < 18 || dist > 280) return false;
    return (dx * fx + dy * fy) / dist > 0.88;
  });
}

function utiliserBonus(k) {
  if (!k.item) return;
  if (k.item === "turbo") {
    k.boost = 1.65;
  } else {
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.95, 14, 14), new THREE.MeshLambertMaterial({ color: "#ffffff", emissive: "#1f4f2b" }));
    scene.add(mesh);
    balles.push({
      x: k.x + Math.cos(k.a) * 28, y: k.y + Math.sin(k.a) * 28,
      vx: Math.cos(k.a) * 440, vy: Math.sin(k.a) * 440,
      rebonds: 4, vie: 4.5, de: k, mesh
    });
  }
  k.item = null;
}

function majKart(k, dt) {
  const cfg = DIFFICULTES[choixDiff];
  let ac = 0, dir = 0;
  if (k.humain) {
    ac = (touches.arrowup || touches.z || touches.w) ? 1 : (touches.arrowdown || touches.s) ? -1 : 0;
    dir = ((touches.arrowright || touches.d) ? 1 : 0) - ((touches.arrowleft || touches.q || touches.a) ? 1 : 0);
  } else {
    k.timerOffset -= dt;
    if (k.timerOffset <= 0) {
      k.offsetIA = (Math.random() * 2 - 1) * (DEMI_PISTE * 0.55);
      k.timerOffset = 1.2 + Math.random() * 2.4;
    }
    const [tx, ty] = cibleIA(k);
    let d = Math.atan2(ty - k.y, tx - k.x) - k.a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    dir = Math.max(-1, Math.min(1, d * cfg.virageIA));
    ac = Math.abs(d) > 1.05 ? 0.35 : 1;
    k.delai -= dt;
    if (k.item && k.delai <= 0 && (k.item === "turbo" || adversaireDevant(k) || k.delai < -1.5)) {
      utiliserBonus(k);
    }
  }
  if (k.stun > 0) { k.stun -= dt; ac = 0; dir = 0; k.a += 10 * dt; k.v -= k.v * 3 * dt; }

  const hors = distPiste(k.x, k.y) > DEMI_PISTE + 4;
  const multIA = k.humain ? 1 : k.fa * cfg.vitesseIA;
  const vmax = (hors ? 105 : VITESSE_BASE * (0.9 + 0.05 * k.p.v) * f(k.kt.v) * multIA) * (k.boost > 0 ? 1.58 : 1);
  if (k.boost > 0) k.boost -= dt;
  if (ac > 0) k.v += 190 * f(k.kt.a) * dt; else if (ac < 0) k.v -= 260 * dt; else k.v -= k.v * 1.2 * dt;
  if (k.v > vmax) k.v -= (k.v - vmax) * 5 * dt;
  if (k.v < -60) k.v = -60;
  k.a += dir * 2.75 * (0.8 + 0.1 * k.p.m) * f(k.kt.m) * dt * Math.max(-1, Math.min(1, k.v / 100));
  k.x = Math.max(20, Math.min(1420, k.x + Math.cos(k.a) * k.v * dt));
  k.y = Math.max(20, Math.min(900, k.y + Math.sin(k.a) * k.v * dt));

  if (Math.hypot(k.x - P[k.wp][0], k.y - P[k.wp][1]) < 90) {
    k.wp = (k.wp + 1) % N;
    if (k.wp === 1) {
      if (k.humain && k.lap > 0) {
        const dureeTour = temps - debutTour;
        if (dureeTour < meilleurTour) meilleurTour = dureeTour;
      }
      if (k.humain) debutTour = temps;
      k.lap++;
      if (k.lap >= N_TOURS && !k.fini) { k.fini = true; k.temps = temps; }
    }
  }
  boites.forEach(b => {
    if (b.actif && !k.item && Math.hypot(k.x - b.x, k.y - b.y) < 34) {
      k.item = Math.random() < 0.5 ? "turbo" : "ballon";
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
  boites.forEach(b => { if (!b.actif && (b.retour -= dt) <= 0) b.actif = true; });

  balles.forEach(b => {
    b.x += b.vx * dt; b.y += b.vy * dt; b.vie -= dt;
    const proche = plusProchePiste(b.x, b.y);
    if (proche.dist > DEMI_PISTE + 8 && b.rebonds > 0) {
      const [tx, ty] = tangentes[proche.idx];
      const dot = b.vx * tx + b.vy * ty;
      const rx = tx * dot, ry = ty * dot;
      b.vx = rx * 2 - b.vx; b.vy = ry * 2 - b.vy;
      const cx = C[proche.idx][0], cy = C[proche.idx][1];
      const dx = b.x - cx, dy = b.y - cy, l = Math.hypot(dx, dy) || 1;
      b.x = cx + (dx / l) * (DEMI_PISTE + 6);
      b.y = cy + (dy / l) * (DEMI_PISTE + 6);
      b.rebonds--;
    }
    karts.forEach(k => {
      if (k !== b.de && b.vie > 0 && Math.hypot(k.x - b.x, k.y - b.y) < 22) {
        k.stun = 1.25; b.vie = 0;
      }
    });
    if (b.vie <= 0) scene.remove(b.mesh);
  });
  balles = balles.filter(b => b.vie > 0);

  if (joueur && joueur.fini) {
    resultat = classement();
    const resume = document.getElementById("resume-chronos");
    if (resume) {
      resume.textContent = `Total : ${fmtChrono(joueur.temps)} • Meilleur tour : ${fmtChrono(meilleurTour)} • IA : ${choixDiff}`;
    }
    const liste = document.getElementById("classement-fin");
    if (liste) {
      liste.innerHTML = resultat.map(k =>
        `<li class="${k.humain ? "moi" : ""}"><span class="pastille" style="background:${k.p.col}">${k.p.num}</span>${k.p.nom}</li>`
      ).join("");
    }
    ecran("ecran-fin"); etat = "fin";
  }
}

// ===================== Affichage =====================
function majScene(dt) {
  karts.forEach(k => {
    k.mesh.position.set((k.x - CENTRE_X) * S, 0, (k.y - CENTRE_Y) * S);
    k.mesh.rotation.y = -k.a;
    k.mesh.userData.flamme.visible = k.boost > 0;
  });
  balles.forEach(b => {
    b.mesh.position.set((b.x - CENTRE_X) * S, 1.05, (b.y - CENTRE_Y) * S);
    b.mesh.rotation.y += dt * 12;
  });
  boites.forEach(b => {
    b.mesh.visible = b.actif; b.mesh.rotation.y += dt * 2; b.mesh.rotation.x += dt;
    b.mesh.material.color.setHSL((performance.now() / 3000 + b.x / 1400) % 1, 1, 0.6);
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

const slot = document.getElementById("slotBonus"), infoTour = document.getElementById("infoTour");
const infoRang = document.getElementById("infoRang"), miniEl = document.getElementById("mini");
const mc = miniEl ? miniEl.getContext("2d") : null;
const chronoTotal = document.getElementById("chronoTotal"), chronoTour = document.getElementById("chronoTour"), chronoBest = document.getElementById("chronoBest");

function majHUD() {
  if (!joueur) return;
  const n = classement().indexOf(joueur) + 1;
  if (slot) {
    if (joueur.item === "turbo") slot.innerHTML = `🚀<small>FUSÉE • ESPACE</small>`;
    else if (joueur.item === "ballon") slot.innerHTML = `⚽<small>BALLON • ESPACE</small>`;
    else slot.innerHTML = `—<small>AUCUN BONUS</small>`;
  }
  if (infoTour) infoTour.textContent = `TOUR ${Math.min(joueur.lap + 1, N_TOURS)} / ${N_TOURS}`;
  if (chronoTotal) chronoTotal.textContent = `Total : ${fmtChrono(temps)}`;
  if (chronoTour) chronoTour.textContent = `Tour : ${fmtChrono(temps - debutTour)}`;
  if (chronoBest) chronoBest.textContent = `Meilleur : ${fmtChrono(meilleurTour)}`;
  if (infoRang) infoRang.innerHTML = `${n}<small>${n === 1 ? "er" : "e"}/${karts.length}</small>`;

  if (mc) {
    const ex = 170 / 1420, ey = 106 / 900;
    mc.clearRect(0, 0, 170, 106); mc.lineWidth = 7; mc.lineJoin = "round"; mc.strokeStyle = "rgba(255,255,255,.85)";
    mc.beginPath(); C.forEach((p, i) => i ? mc.lineTo(p[0] * ex, p[1] * ey) : mc.moveTo(p[0] * ex, p[1] * ey)); mc.closePath(); mc.stroke();
    karts.forEach(q => {
      mc.fillStyle = q.p.col; mc.strokeStyle = "#fff"; mc.lineWidth = q.humain ? 3 : 1;
      mc.beginPath(); mc.arc(q.x * ex, q.y * ey, q.humain ? 5 : 3.5, 0, 7); mc.fill(); mc.stroke();
    });
  }
}

function boucle(t) {
  const dt = Math.min(0.05, (t - dernier) / 1000 || 0);
  dernier = t;
  maj(dt);
  if (etat === "menu" || etat === "fin") {
    orbite += dt * 0.14; cam.fov = 55; cam.updateProjectionMatrix();
    cam.position.set(Math.cos(orbite) * 115, 62, Math.sin(orbite) * 115); cam.lookAt(0, 0, 0);
  } else { majScene(dt); suivreCamera(dt, joueur); majHUD(); }
  rendu.render(scene, cam);
  requestAnimationFrame(boucle);
}
ecran("ecran-titre");
requestAnimationFrame(boucle);
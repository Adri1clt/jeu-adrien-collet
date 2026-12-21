// ---------- Réglages faciles à modifier ----------
const W = 960, H = 600;
const N_TOURS = 3;          // nombre de tours
const VITESSE_BASE = 200;   // vitesse maximale de base (pixels par seconde)

// Les points du circuit (la route passe de point en point, en boucle)
const P = [[480,80],[780,80],[880,170],[880,330],[800,430],[680,430],[620,340],
           [520,340],[460,430],[380,520],[200,520],[90,430],[90,230],[190,110]];
const N = P.length;

// Les joueurs (fictifs). v = vitesse, m = maniabilité (de 1 à 5)
const JOUEURS = [
  { nom: "Le Dribbleur",   num: 7,  col: "#ef4444", v: 2, m: 4 },
  { nom: "Mur d'Acier",    num: 5,  col: "#3b82f6", v: 4, m: 2 },
  { nom: "Le Buteur",      num: 9,  col: "#f97316", v: 5, m: 1 },
  { nom: "Gardien Éclair", num: 1,  col: "#22c55e", v: 3, m: 3 },
  { nom: "Le Capitaine",   num: 10, col: "#a855f7", v: 3, m: 3 },
  { nom: "Le Magicien",    num: 11, col: "#06b6d4", v: 1, m: 5 },
  { nom: "Le Tacleur",     num: 4,  col: "#ec4899", v: 2, m: 4 },
  { nom: "Le Sprinter",    num: 14, col: "#eab308", v: 4, m: 2 }
];

// ---------- Variables ----------
const cv = document.getElementById("cv"), ctx = cv.getContext("2d");
const menu = document.getElementById("menu"), persos = document.getElementById("persos");
let etat = "menu", karts = [], boites = [], balles = [], joueur = null;
let cpt = 0, temps = 0, resultat = [], dernier = 0;
const touches = {};

// ---------- Clavier ----------
addEventListener("keydown", e => {
  const k = e.key.toLowerCase();
  touches[k] = true;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  if (k === " " && etat === "course") utiliserBonus(joueur);
  if (k === "enter" && etat === "fin") { etat = "menu"; menu.style.display = "flex"; }
});
addEventListener("keyup", e => { touches[e.key.toLowerCase()] = false; });

// ---------- Menu de sélection ----------
JOUEURS.forEach((j, i) => {
  const c = document.createElement("div");
  c.className = "carte";
  c.innerHTML = `<div class="maillot" style="background:${j.col}">${j.num}</div><br><b>${j.nom}</b><br>` +
    `Vitesse ${"★".repeat(j.v)}${"☆".repeat(5 - j.v)}<br>Virages ${"★".repeat(j.m)}${"☆".repeat(5 - j.m)}`;
  c.onclick = () => demarrer(i);
  persos.appendChild(c);
});

function demarrer(choix) {
  menu.style.display = "none";
  // Le joueur démarre en 7e position sur la grille, les autres se placent autour
  const ordre = JOUEURS.map((_, i) => i).filter(i => i !== choix);
  ordre.splice(6, 0, choix);
  karts = ordre.map((idx, slot) => {
    const j = JOUEURS[idx], x = 468 - Math.floor(slot / 2) * 36;
    const yc = 80 + (480 - x) * 0.103;
    return { j, x, y: yc + (slot % 2 ? 16 : -16), a: 0, v: 0, wp: 1, lap: 0, item: null, boost: 0,
             stun: 0, humain: idx === choix, fini: false, temps: 0, delai: 2, fa: 0.9 + Math.random() * 0.07 };
  });
  joueur = karts.find(k => k.humain);
  boites = [1, 3, 6, 9, 11].map(i => ({ x: (P[i][0] + P[i + 1][0]) / 2, y: (P[i][1] + P[i + 1][1]) / 2, actif: true, retour: 0 }));
  balles = []; temps = 0; cpt = 4; etat = "compte";
}

// ---------- Outils ----------
function distSeg(px, py, a, b) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let t = ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy);
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (a[0] + t * dx), py - (a[1] + t * dy));
}
function distPiste(x, y) {
  let m = 1e9;
  for (let i = 0; i < N; i++) m = Math.min(m, distSeg(x, y, P[i], P[(i + 1) % N]));
  return m;
}
function progres(k) {
  const w = k.wp === 0 ? N : k.wp;
  return k.lap * N + w - Math.hypot(k.x - P[k.wp][0], k.y - P[k.wp][1]) / 600;
}
function classement() {
  return [...karts].sort((a, b) => a.fini && b.fini ? a.temps - b.temps : a.fini ? -1 : b.fini ? 1 : progres(b) - progres(a));
}

// ---------- Bonus ----------
function utiliserBonus(k) {
  if (!k.item) return;
  if (k.item === "turbo") k.boost = 1.4;
  else balles.push({ x: k.x + Math.cos(k.a) * 24, y: k.y + Math.sin(k.a) * 24, a: k.a, vie: 2.2, de: k });
  k.item = null;
}

// ---------- Mise à jour d'un kart ----------
function majKart(k, dt) {
  let ac = 0, dir = 0;
  if (k.humain) {
    ac = (touches.arrowup || touches.z || touches.w) ? 1 : (touches.arrowdown || touches.s) ? -1 : 0;
    dir = ((touches.arrowright || touches.d) ? 1 : 0) - ((touches.arrowleft || touches.q || touches.a) ? 1 : 0);
  } else {
    const t = P[k.wp];
    let d = Math.atan2(t[1] - k.y, t[0] - k.x) - k.a;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    dir = Math.max(-1, Math.min(1, d * 2));
    ac = Math.abs(d) > 0.9 ? 0 : 1;
    k.delai -= dt;
    if (k.item && k.delai <= 0) utiliserBonus(k);
  }
  if (k.stun > 0) { k.stun -= dt; ac = 0; dir = 0; k.a += 10 * dt; k.v -= k.v * 3 * dt; }

  const hors = distPiste(k.x, k.y) > 44;           // hors de la route = ralenti
  let vmax = (hors ? 80 : VITESSE_BASE * (0.9 + 0.05 * k.j.v) * (k.humain ? 1 : k.fa)) * (k.boost > 0 ? 1.55 : 1);
  if (k.boost > 0) k.boost -= dt;
  if (ac > 0) k.v += 180 * dt; else if (ac < 0) k.v -= 260 * dt; else k.v -= k.v * 1.2 * dt;
  if (k.v > vmax) k.v -= (k.v - vmax) * 5 * dt;
  if (k.v < -60) k.v = -60;
  k.a += dir * 2.7 * (0.8 + 0.1 * k.j.m) * dt * Math.max(-1, Math.min(1, k.v / 100));
  k.x = Math.max(10, Math.min(W - 10, k.x + Math.cos(k.a) * k.v * dt));
  k.y = Math.max(10, Math.min(H - 10, k.y + Math.sin(k.a) * k.v * dt));

  // Points de passage et tours
  if (Math.hypot(k.x - P[k.wp][0], k.y - P[k.wp][1]) < 65) {
    k.wp = (k.wp + 1) % N;
    if (k.wp === 1) {
      k.lap++;
      if (k.lap >= N_TOURS && !k.fini) { k.fini = true; k.temps = temps; }
    }
  }
  // Ramasser une boîte à bonus
  boites.forEach(b => {
    if (b.actif && !k.item && Math.hypot(k.x - b.x, k.y - b.y) < 24) {
      k.item = Math.random() < 0.5 ? "turbo" : "ballon";
      k.delai = 1 + Math.random() * 3;
      b.actif = false; b.retour = 5;
    }
  });
}

function maj(dt) {
  if (etat === "compte") { cpt -= dt; if (cpt <= 1) etat = "course"; }
  if (etat !== "course") return;
  temps += dt;
  karts.forEach(k => majKart(k, dt));
  // Les karts se poussent entre eux
  for (let i = 0; i < karts.length; i++) for (let j = i + 1; j < karts.length; j++) {
    const a = karts[i], b = karts[j], d = Math.hypot(a.x - b.x, a.y - b.y);
    if (d < 22 && d > 0) {
      const p = (22 - d) / 2, nx = (a.x - b.x) / d, ny = (a.y - b.y) / d;
      a.x += nx * p; a.y += ny * p; b.x -= nx * p; b.y -= ny * p;
    }
  }
  boites.forEach(b => { if (!b.actif && (b.retour -= dt) <= 0) b.actif = true; });
  // Ballons lancés
  balles.forEach(b => {
    b.x += Math.cos(b.a) * 380 * dt; b.y += Math.sin(b.a) * 380 * dt; b.vie -= dt;
    karts.forEach(k => {
      if (k !== b.de && b.vie > 0 && Math.hypot(k.x - b.x, k.y - b.y) < 18) { k.stun = 1.1; b.vie = 0; }
    });
  });
  balles = balles.filter(b => b.vie > 0);
  if (joueur.fini) { resultat = classement(); etat = "fin"; }
}

// ---------- Dessin ----------
function dessinerPiste() {
  ctx.fillStyle = "#2f8f46"; ctx.fillRect(0, 0, W, H);
  ctx.lineJoin = "round"; ctx.lineCap = "round";
  const chemin = () => { ctx.beginPath(); P.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); };
  ctx.lineWidth = 96; ctx.setLineDash([20, 20]);
  ctx.strokeStyle = "#e11d48"; chemin(); ctx.stroke();
  ctx.strokeStyle = "#fff"; ctx.lineDashOffset = 20; chemin(); ctx.stroke();
  ctx.setLineDash([]); ctx.lineDashOffset = 0;
  ctx.lineWidth = 84; ctx.strokeStyle = "#4b5563"; chemin(); ctx.stroke();
  ctx.lineWidth = 3; ctx.setLineDash([16, 16]); ctx.strokeStyle = "rgba(255,255,255,.6)"; chemin(); ctx.stroke();
  ctx.setLineDash([]);
  for (let i = 0; i < 8; i++) {            // ligne de départ en damier
    ctx.fillStyle = i % 2 ? "#fff" : "#111"; ctx.fillRect(476, 38 + i * 11, 8, 11);
  }
}
function dessinerKart(k) {
  ctx.save(); ctx.translate(k.x, k.y); ctx.rotate(k.a);
  if (k.boost > 0) { ctx.fillStyle = "#fb923c"; ctx.fillRect(-24, -4, 12, 8); }
  ctx.fillStyle = "#111";
  [[-9, -11], [-9, 7], [7, -11], [7, 7]].forEach(r => ctx.fillRect(r[0], r[1], 7, 4));
  ctx.fillStyle = k.j.col; ctx.strokeStyle = "#fff"; ctx.lineWidth = 2;
  ctx.fillRect(-13, -8, 26, 16); ctx.strokeRect(-13, -8, 26, 16);
  ctx.restore();
  ctx.fillStyle = "#fff"; ctx.font = "bold 11px sans-serif"; ctx.textAlign = "center";
  ctx.fillText(k.j.num, k.x, k.y + 4);
  if (k.humain) { ctx.strokeStyle = "#f2b705"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(k.x, k.y, 19, 0, 7); ctx.stroke(); }
}
function texte(t, x, y, taille, couleur) {
  ctx.fillStyle = couleur || "#fff"; ctx.font = `bold ${taille}px "Trebuchet MS", sans-serif`; ctx.textAlign = "center"; ctx.fillText(t, x, y);
}
function rang(n) { return n === 1 ? "1er" : n + "e"; }

function dessiner() {
  dessinerPiste();
  if (!karts.length) return;
  boites.forEach(b => { if (b.actif) { ctx.fillStyle = "#f2b705"; ctx.fillRect(b.x - 12, b.y - 12, 24, 24); texte("?", b.x, b.y + 7, 20, "#14281d"); } });
  karts.forEach(dessinerKart);
  balles.forEach(b => { ctx.fillStyle = "#fff"; ctx.strokeStyle = "#111"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(b.x, b.y, 8, 0, 7); ctx.fill(); ctx.stroke(); });
  // Affichage en haut à gauche
  ctx.fillStyle = "rgba(20,40,29,.8)"; ctx.fillRect(10, 10, 210, 78);
  ctx.textAlign = "left"; ctx.fillStyle = "#fff"; ctx.font = "bold 16px 'Trebuchet MS', sans-serif";
  ctx.fillText(`Tour ${Math.min(joueur.lap + 1, N_TOURS)} / ${N_TOURS}`, 20, 34);
  ctx.fillText(`Position ${rang(classement().indexOf(joueur) + 1)} / ${karts.length}`, 20, 56);
  ctx.fillText(`Bonus : ${joueur.item === "turbo" ? "Turbo" : joueur.item === "ballon" ? "Ballon" : "aucun"}`, 20, 78);
  if (etat === "compte") texte(cpt > 3 ? "3" : cpt > 2 ? "2" : "1", W / 2, 320, 110, "#f2b705");
  if (etat === "course" && temps < 1) texte("GO !", W / 2, 320, 110, "#f2b705");
  if (etat === "fin") {
    ctx.fillStyle = "rgba(20,40,29,.9)"; ctx.fillRect(280, 60, 400, 480);
    texte("Course terminée !", W / 2, 110, 30);
    texte(`Tu finis ${rang(resultat.indexOf(joueur) + 1)}`, W / 2, 145, 22, "#f2b705");
    resultat.forEach((k, i) => {
      ctx.textAlign = "left"; ctx.fillStyle = k.humain ? "#f2b705" : "#fff"; ctx.font = "bold 18px 'Trebuchet MS', sans-serif";
      ctx.fillText(`${i + 1}. ${k.j.nom}`, 330, 195 + i * 38);
    });
    texte("Appuie sur Entrée pour rejouer", W / 2, 520, 16);
  }
}

function boucle(t) {
  const dt = Math.min(0.05, (t - dernier) / 1000 || 0);
  dernier = t; maj(dt); dessiner();
  requestAnimationFrame(boucle);
}
requestAnimationFrame(boucle);
"use strict";

/* =========================================================
   Données : les arborescences
   ========================================================= */

// Arborescence de l'activité 1 (même disposition que le schéma du document),
// prolongée de deux niveaux (dossier5 à dossier8, fichier8 à fichier11)
const ACTIVITE = {
  name: "/", children: [
    { name: "dossier2", children: [
      { name: "fichier1.css" },
      { name: "dossier3", children: [
        { name: "fichier5.svg" },
        { name: "fichier3.jpg" },
        { name: "dossier5", children: [
          { name: "dossier6", children: [{ name: "fichier8.png" }, { name: "fichier9.mp3" }] },
        ] },
      ] },
      { name: "dossier4", children: [
        { name: "fichier7.odp" },
        { name: "fichier6.html" },
        { name: "dossier7", children: [
          { name: "fichier10.txt" },
          { name: "dossier8", children: [{ name: "fichier11.pdf" }] },
        ] },
      ] },
    ] },
    { name: "fichier2.txt" },
    { name: "dossier1", children: [{ name: "fichier4.js" }] },
  ],
};

// Un petit site web, pour les exercices "comme en vrai" (liens HTML, images, CSS)
const SITE = {
  name: "/", children: [
    { name: "index.html" },
    { name: "css", children: [{ name: "style.css" }] },
    { name: "images", children: [
      { name: "logo.png" },
      { name: "photos", children: [{ name: "plage.jpg" }] },
    ] },
    { name: "pages", children: [
      { name: "contact.html" },
      { name: "sport", children: [{ name: "foot.html" }, { name: "basket.html" }] },
    ] },
  ],
};

let NODE_ID = 0;
function prepare(node, parent = null, depth = 0) {
  node.id = ++NODE_ID;
  node.parent = parent;
  node.depth = depth;
  node.isDir = Array.isArray(node.children);
  if (node.isDir) node.children.forEach(c => prepare(c, node, depth + 1));
  return node;
}
prepare(ACTIVITE);
prepare(SITE);

function allNodes(root) {
  const out = [];
  (function walk(n) { out.push(n); if (n.isDir) n.children.forEach(walk); })(root);
  return out;
}
const files = root => allNodes(root).filter(n => !n.isDir);
const findByName = (root, name) => allNodes(root).find(n => n.name === name);

/* =========================================================
   Chemins
   ========================================================= */

function chain(node) {             // de la racine jusqu'au nœud (inclus)
  const c = [];
  for (let n = node; n; n = n.parent) c.unshift(n);
  return c;
}
function absolutePath(node) {
  if (!node.parent) return "/";
  return "/" + chain(node).slice(1).map(n => n.name).join("/");
}
function relativePath(fromDir, target) {
  const a = chain(fromDir), b = chain(target);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  const ups = a.length - i;
  const downs = b.slice(i).map(n => n.name);
  const parts = Array(ups).fill("..").concat(downs);
  return parts.length ? parts.join("/") : ".";
}
// route (liste de nœuds) entre deux nœuds de l'arbre, en passant par l'ancêtre commun
function route(from, to) {
  const a = chain(from), b = chain(to);
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return a.slice(i - 1).reverse().concat(b.slice(i));
}

// Un fichier posé directement à la racine : depuis lui, le chemin relatif serait
// le chemin absolu sans le / du début. On évite ce cas, qui brouille la différence
// entre les deux sortes de chemins.
const aLaRacine = n => !n.parent || !n.parent.parent;

const norm = s => s.replace(/\s+/g, "").toLowerCase();

/**
 * Suit un chemin écrit par l'élève.
 * startDir : dossier de départ pour un chemin relatif.
 * Renvoie { steps: [{seg, text, node, kind}], node, error, absolute, fuzzy }
 */
function resolve(root, startDir, input) {
  const res = { steps: [], node: null, error: null, absolute: false, fuzzy: false };
  let s = input.trim();
  if (!s) { res.error = "Le chemin est vide."; return res; }
  if (s.includes("\\")) {
    res.error = "Dans une URL, on sépare les dossiers avec / (barre oblique) et pas avec \\ (barre oblique inversée).";
    res.steps.push({ seg: s, text: res.error, node: null, kind: "err" });
    return res;
  }
  let cur;
  if (s.startsWith("/")) {
    res.absolute = true;
    cur = root;
    res.steps.push({ seg: "/", text: "Le chemin commence par / : on part de la racine.", node: root, kind: "root" });
    s = s.replace(/^\/+/, "");
  } else {
    cur = startDir;
    res.steps.push({ seg: "", text: `Pas de / au début : chemin relatif, on part du dossier ${label(startDir)}.`, node: startDir, kind: "start" });
  }
  const tokens = s.split("/");
  for (let k = 0; k < tokens.length; k++) {
    const raw = tokens[k];
    const last = k === tokens.length - 1;
    const seg = raw + (last ? "" : "/");
    if (raw === "" ) { if (!last) res.steps.push({ seg: "/", text: "Barre oblique en trop : on l'ignore.", node: cur, kind: "stay" }); continue; }
    if (raw === ".") { res.steps.push({ seg, text: "« . » veut dire « ici » : on reste dans " + label(cur) + ".", node: cur, kind: "stay" }); continue; }
    if (raw === "..") {
      if (!cur.parent) {
        res.error = "Impossible de remonter : on est déjà à la racine, elle n'a pas de dossier parent.";
        res.steps.push({ seg, text: res.error, node: cur, kind: "err" });
        return res;
      }
      cur = cur.parent;
      res.steps.push({ seg, text: `« .. » : on remonte d'un niveau, dans ${label(cur)}.`, node: cur, kind: "up" });
      continue;
    }
    if (!cur.isDir) {
      res.error = `${cur.name} est un fichier, pas un dossier : on ne peut pas entrer dedans.`;
      res.steps.push({ seg, text: res.error, node: cur, kind: "err" });
      return res;
    }
    let child = cur.children.find(c => c.name === raw);
    if (!child) {
      child = cur.children.find(c => norm(c.name) === norm(raw));
      if (child) res.fuzzy = true;
    }
    if (!child) {
      const inside = cur.children.map(c => c.name).join(", ");
      res.error = `Il n'y a pas de « ${raw} » dans ${label(cur)}. On y trouve seulement : ${inside}.`;
      res.steps.push({ seg, text: res.error, node: cur, kind: "err" });
      return res;
    }
    cur = child;
    res.steps.push({
      seg,
      text: child.isDir ? `On descend dans le dossier ${child.name}.` : `On arrive sur le fichier ${child.name}.`,
      node: child, kind: "down",
    });
  }
  res.node = cur;
  return res;
}
function label(n) { return n.parent ? n.name : "racine /"; }

/* =========================================================
   Dessin de l'arbre (SVG)
   ========================================================= */

const SVGNS = "http://www.w3.org/2000/svg";
function el(tag, attrs = {}, parent) {
  const e = document.createElementNS(SVGNS, tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(e);
  return e;
}
const CHAR_W = 8.6;
const boxW = t => t.length * CHAR_W + 22;

class TreeView {
  // anonyme : tous les fichiers sont affichés « fichier », sans leur nom
  constructor(container, root, onClick, anonyme = false) {
    this.anonyme = anonyme;
    this.container = container;
    this.root = root;
    this.onClick = onClick;
    this.nodeClasses = new Map();   // id -> Set
    this.edgeClasses = new Map();   // id de l'enfant -> Set
    this.timers = [];
    this.mode = null;
    this.render();
    this._ro = new ResizeObserver(() => {
      const m = this.pickMode();
      if (m !== this.mode) this.render();
    });
    this._ro.observe(container);
  }
  texte(n) { return !n.parent ? "/ racine" : (this.anonyme && !n.isDir ? "fichier" : n.name); }
  pickMode() {
    const cw = this.container.clientWidth || 800;
    if (cw < 560) return "list";
    // si l'arbre devrait être trop réduit pour rester lisible, on passe en liste
    const { w } = this.layout("tree");
    return cw / w < 0.62 ? "list" : "tree";
  }

  layout(mode) {
    const nodes = allNodes(this.root);
    if (mode === "tree") {
      // placement compact : chaque sous-arbre est poussé à droite juste assez
      // pour ne chevaucher son voisin à aucune profondeur
      const GAPX = 14, GAP = 76, PAD = 16;
      const sub = n => {
        const w = boxW(this.texte(n));
        const cont = new Map([[n.depth, [-w / 2, w / 2]]]);
        if (!n.isDir || !n.children.length) return cont;
        const acc = new Map(), offs = [];
        n.children.forEach(c => {
          const cc = sub(c);
          let off = offs.length ? -Infinity : 0;
          if (offs.length) for (const [d, [l]] of cc) if (acc.has(d)) off = Math.max(off, acc.get(d)[1] + GAPX - l);
          if (off === -Infinity) off = offs[offs.length - 1];
          offs.push(off);
          for (const [d, [l, r]] of cc) {
            const cur = acc.get(d);
            acc.set(d, cur ? [Math.min(cur[0], l + off), Math.max(cur[1], r + off)] : [l + off, r + off]);
          }
        });
        const mid = (offs[0] + offs[offs.length - 1]) / 2;
        n.children.forEach((c, i) => { c._dx = offs[i] - mid; });
        for (const [d, [l, r]] of acc) cont.set(d, [l - mid, r - mid]);
        return cont;
      };
      const cont = sub(this.root);
      let minL = Infinity, maxR = -Infinity;
      for (const [l, r] of cont.values()) { minL = Math.min(minL, l); maxR = Math.max(maxR, r); }
      (function place(n, x) {
        n._x = x; n._y = PAD + 14 + n.depth * GAP;
        if (n.isDir) n.children.forEach(c => place(c, x + c._dx));
      })(this.root, PAD - minL);
      const maxDepth = Math.max(...nodes.map(n => n.depth));
      return { w: PAD * 2 + maxR - minL, h: PAD * 2 + 28 + maxDepth * GAP };
    }
    // mode liste (petits écrans) : comme un explorateur de fichiers
    const ROW = 40, IND = 26, PAD = 8;
    nodes.forEach((n, i) => { n._x = PAD + n.depth * IND; n._y = PAD + i * ROW; });
    const w = Math.max(...nodes.map(n => n._x + boxW(this.texte(n)))) + PAD;
    return { w: Math.max(w, 300), h: PAD * 2 + nodes.length * ROW };
  }

  render() {
    this.mode = this.pickMode();
    const { w, h } = this.layout(this.mode);
    this.container.innerHTML = "";
    const svg = el("svg", { viewBox: `0 0 ${w} ${h}`, role: "img", "aria-label": "Arborescence de fichiers" });
    if (this.mode === "list") svg.style.maxWidth = (w * 1.15) + "px";
    const gEdges = el("g", {}, svg), gNodes = el("g", {}, svg);
    this.nodeEls = new Map();
    this.edgeEls = new Map();
    const H = 28;
    for (const n of allNodes(this.root)) {
      if (n.parent) {
        const p = n.parent;
        let d;
        if (this.mode === "tree") d = `M${p._x} ${p._y + H / 2} L${n._x} ${n._y - H / 2}`;
        else d = `M${p._x + 12} ${p._y + H / 2} V${n._y} H${n._x}`;
        const e = el("path", { d, class: "t-edge" }, gEdges);
        this.edgeEls.set(n.id, e);
      }
      const bw = boxW(this.texte(n));
      const x = this.mode === "tree" ? n._x - bw / 2 : n._x;
      const g = el("g", {
        class: "t-node " + (n.parent ? (n.isDir ? "folder" : "file") : "root"),
        tabindex: "0", role: "button",
        "aria-label": n.isDir ? "dossier " + label(n) : (this.anonyme ? "fichier" : "fichier " + n.name),
      }, gNodes);
      el("rect", { x, y: n._y - H / 2, width: bw, height: H, rx: n.isDir ? 4 : 12 }, g);
      const t = el("text", { x: x + bw / 2, y: n._y + 5, "text-anchor": "middle" }, g);
      t.textContent = this.texte(n);
      if (this.onClick) {
        g.addEventListener("click", () => this.onClick(n));
        g.addEventListener("keydown", ev => { if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); this.onClick(n); } });
      } else g.style.cursor = "default";
      this.nodeEls.set(n.id, g);
    }
    this.container.appendChild(svg);
    this.applyClasses();
  }

  applyClasses() {
    for (const [id, g] of this.nodeEls) {
      const set = this.nodeClasses.get(id);
      ["route", "start", "target", "here", "good", "bad", "dim"].forEach(c => g.classList.toggle(c, !!(set && set.has(c))));
    }
    for (const [id, e] of this.edgeEls) {
      const set = this.edgeClasses.get(id);
      e.classList.toggle("route", !!(set && set.has("route")));
    }
  }
  add(node, cls) {
    if (!this.nodeClasses.has(node.id)) this.nodeClasses.set(node.id, new Set());
    this.nodeClasses.get(node.id).add(cls);
    this.applyClasses();
  }
  remove(cls) {
    for (const s of this.nodeClasses.values()) s.delete(cls);
    this.applyClasses();
  }
  edge(a, b) {
    const child = a.parent === b ? a : b;
    if (!this.edgeClasses.has(child.id)) this.edgeClasses.set(child.id, new Set());
    this.edgeClasses.get(child.id).add("route");
  }
  clearRoute() {
    this.timers.forEach(clearTimeout);
    this.timers = [];
    for (const s of this.nodeClasses.values()) { s.delete("route"); s.delete("here"); s.delete("good"); s.delete("bad"); }
    this.edgeClasses.clear();
    this.applyClasses();
  }
  /** Anime une suite de nœuds. onStep(i) est appelé à chaque étape. */
  animate(nodes, onStep, delay = 650) {
    this.clearRoute();
    nodes.forEach((n, i) => {
      this.timers.push(setTimeout(() => {
        this.remove("here");
        if (i > 0 && n && nodes[i - 1] && n !== nodes[i - 1]) this.edge(nodes[i - 1], n);
        if (n) { this.add(n, "route"); this.add(n, "here"); }
        if (onStep) onStep(i);
      }, i * delay));
    });
    return nodes.length * delay;
  }
}

/* =========================================================
   Affichage d'un chemin animé (morceaux + étapes)
   ========================================================= */

function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])); }

/** Construit le HTML d'un chemin dont les morceaux s'allument un par un. */
function pathAnimHTML(steps, withList = true) {
  const segs = steps.map((s, i) => s.seg ? `<span data-i="${i}" class="${s.kind === "up" ? "up" : ""}">${esc(s.seg)}</span>` : "").join("");
  const list = withList ? `<ol class="steplist">${steps.map((s, i) => `<li data-i="${i}" class="${s.kind === "err" ? "err" : ""}">${esc(s.text)}</li>`).join("")}</ol>` : "";
  return `<div class="bigpath">${segs || "&nbsp;"}</div>${list}`;
}
function lightStep(box, i) {
  box.querySelectorAll(`[data-i="${i}"]`).forEach(e => e.classList.add("on"));
}
/** Joue un résultat de resolve() dans l'arbre et dans la boîte. */
function play(view, box, res, after) {
  const nodes = res.steps.map(s => s.node);
  const total = view.animate(nodes, i => lightStep(box, i));
  if (after) view.timers.push(setTimeout(after, total));
}

/** Les étapes "idéales" pour aller de startDir à target (pour les corrections). */
function idealSteps(root, startDir, target, absolute) {
  const p = absolute ? absolutePath(target) : relativePath(startDir, target);
  return { path: p, res: resolve(root, startDir, p) };
}

/* =========================================================
   Suivi de la progression (site élèves)
   Quand l'appli est ouverte dans le site élèves (dans un cadre), elle prévient
   la page qui l'entoure : étape terminée ou série d'exercices finie. Ouverte
   seule (GitHub Pages), elle n'envoie rien.
   ========================================================= */

const dejaSignale = new Set();
function signaler(type, info = {}) {
  if (type === "etape") { if (dejaSignale.has(info.etape)) return; dejaSignale.add(info.etape); }
  try {
    if (window.parent !== window) window.parent.postMessage({ source: "snt-app", app: "chemins", type, ...info }, "*");
  } catch (e) { /* pas de page autour */ }
}

/* =========================================================
   Navigation entre les étapes
   ========================================================= */

const stepButtons = document.querySelectorAll(".steps button");
function goto(step) {
  stepButtons.forEach(b => b.classList.toggle("active", b.dataset.step === step));
  document.querySelectorAll(".step").forEach(s => s.classList.toggle("active", s.id === "step-" + step));
  window.scrollTo({ top: 0, behavior: "smooth" });
  try { localStorage.setItem("snt-chemins-step", step); } catch (e) { /* stockage indisponible */ }
}
stepButtons.forEach(b => b.addEventListener("click", () => goto(b.dataset.step)));
document.querySelectorAll("[data-goto]").forEach(b => b.addEventListener("click", () => goto(b.dataset.goto)));

/* =========================================================
   Pages d'explication (étapes 1 à 3) : bouton « Document lu »
   L'élève valide la page en cliquant sur ce bouton, puis sur « Suivant ».
   ========================================================= */

document.querySelectorAll("[data-lu]").forEach(b => {
  const etape = b.dataset.lu, cle = "snt-chemins-lu-" + etape;
  const marquer = () => { b.classList.add("fait"); b.textContent = "✔ Document lu"; b.setAttribute("aria-pressed", "true"); };
  try { if (localStorage.getItem(cle)) marquer(); } catch (e) { /* stockage indisponible */ }
  b.addEventListener("click", () => {
    marquer();
    try { localStorage.setItem(cle, "1"); } catch (e) { /* stockage indisponible */ }
    signaler("etape", { etape });
  });
});

/* =========================================================
   Étape 1 : l'URL
   ========================================================= */

(function stepUrl() {
  const viewUrl = new TreeView(document.getElementById("tree-url"), ACTIVITE, null);
  const [d2, d4, d7, d8, f11] = ["dossier2", "dossier4", "dossier7", "dossier8", "fichier11.pdf"].map(x => findByName(ACTIVITE, x));
  const parts = [
    { txt: "https://", cls: "p-proto", title: "Le protocole",
      html: "<p><code>https://</code> indique le <strong>protocole</strong> : la « langue » que parlent le navigateur et le serveur. Ici HTTP sécurisé (le S de HTTPS). Tu le verras dans l'activité 3.</p>" },
    { txt: "www.example.com", cls: "p-domain", title: "Le nom de domaine",
      html: "<p><code>www.example.com</code> est le <strong>nom de domaine</strong> : il désigne le serveur qui contient le fichier. Le DNS le traduit en adresse IP (thème 1).</p>" },
    { txt: "/", cls: "p-path", node: [ACTIVITE], title: "La racine",
      html: "<p>Le premier <code>/</code> après le nom de domaine, c'est la <strong>racine</strong> du serveur : le point de départ de l'arborescence.</p>" },
    { txt: "dossier2/", cls: "p-path", node: [ACTIVITE, d2],
      html: "<p><code>dossier2/</code> : on entre dans le dossier <strong>dossier2</strong>, qui est dans la racine.</p>" },
    { txt: "dossier4/", cls: "p-path", node: [ACTIVITE, d2, d4],
      html: "<p><code>dossier4/</code> : puis dans le dossier <strong>dossier4</strong>, qui est dans dossier2.</p>" },
    { txt: "dossier7/", cls: "p-path", node: [ACTIVITE, d2, d4, d7],
      html: "<p><code>dossier7/</code> : on descend encore, dans <strong>dossier7</strong>, qui est dans dossier4.</p>" },
    { txt: "dossier8/", cls: "p-path", node: [ACTIVITE, d2, d4, d7, d8],
      html: "<p><code>dossier8/</code> : et encore un cran, dans <strong>dossier8</strong>, qui est dans dossier7.</p>" },
    { txt: "fichier11.pdf", cls: "p-path", node: [ACTIVITE, d2, d4, d7, d8, f11],
      html: "<p><code>fichier11.pdf</code> : enfin, le <strong>fichier</strong> demandé, un document PDF.</p><p>Toute la fin de l'URL, <code>/dossier2/dossier4/dossier7/dossier8/fichier11.pdf</code>, est le <strong>chemin</strong> du fichier sur le serveur. Il commence par <code>/</code> : c'est un <strong>chemin absolu</strong>. Chaque <code>/</code> sépare un dossier du suivant.</p>" },
  ];
  const bar = document.getElementById("urlbar"), box = document.getElementById("url-explain");
  parts.forEach(p => {
    const b = document.createElement("button");
    b.textContent = p.txt;
    b.className = p.cls;
    b.addEventListener("click", () => {
      bar.querySelectorAll("button").forEach(x => x.classList.remove("active"));
      b.classList.add("active");
      box.innerHTML = p.html;
      if (p.node) viewUrl.animate(p.node, null, 350); else viewUrl.clearRoute();
    });
    bar.appendChild(b);
  });
})();

/* =========================================================
   Étape 2 : chemin absolu
   ========================================================= */

(function stepAbsolu() {
  const box = document.getElementById("absolu-result");
  const view = new TreeView(document.getElementById("tree-absolu"), ACTIVITE, n => {
    view.remove("target");
    view.add(n, "target");
    const p = absolutePath(n);
    const res = resolve(ACTIVITE, ACTIVITE, p);
    box.innerHTML = `<p>Chemin absolu ${n.isDir ? "du dossier" : "du fichier"} <strong>${esc(label(n))}</strong> :</p>` + pathAnimHTML(res.steps);
    play(view, box, res);
  });
})();

/* =========================================================
   Étape 3 : chemin relatif
   ========================================================= */

(function stepRelatif() {
  const box = document.getElementById("relatif-result");
  const bStart = document.getElementById("pick-start"), bTarget = document.getElementById("pick-target");
  let mode = "start";
  let start = findByName(ACTIVITE, "fichier11.pdf");
  let target = findByName(ACTIVITE, "fichier8.png");
  function setMode(m) {
    mode = m;
    bStart.classList.toggle("active", m === "start"); bStart.setAttribute("aria-checked", m === "start");
    bTarget.classList.toggle("active", m === "target"); bTarget.setAttribute("aria-checked", m === "target");
  }
  bStart.addEventListener("click", () => setMode("start"));
  bTarget.addEventListener("click", () => setMode("target"));

  const view = new TreeView(document.getElementById("tree-relatif"), ACTIVITE, n => {
    if (mode === "start") {
      if (n.isDir) { box.innerHTML = `<div class="verdict ko">Choisis un <strong>fichier</strong> de départ : c'est le fichier dans lequel on écrit le chemin.</div>`; return; }
      if (aLaRacine(n)) { box.innerHTML = `<div class="verdict ko">Choisis un fichier de départ rangé dans un dossier (pas directement à la racine).</div>`; return; }
      start = n; setMode("target");
    } else {
      if (n === start) { box.innerHTML = `<div class="verdict ko">La cible doit être différente du fichier de départ.</div>`; return; }
      target = n;
    }
    show();
  });

  function show() {
    view.remove("start"); view.remove("target");
    view.add(start, "start");
    if (target) view.add(target, "target");
    if (!target) { box.innerHTML = `<p>Départ : <strong>${esc(start.name)}</strong>. Choisis maintenant la cible.</p>`; return; }
    const dir = start.parent;
    const rel = relativePath(dir, target);
    const res = resolve(ACTIVITE, dir, rel);
    const ups = (rel.match(/\.\./g) || []).length;
    box.innerHTML =
      `<p>Le fichier <span class="tag start">${esc(start.name)}</span> se trouve dans <strong>${esc(label(dir))}</strong>. ` +
      `Pour atteindre <span class="tag target">${esc(target.name)}</span>, le chemin relatif est :</p>` +
      pathAnimHTML(res.steps) +
      `<p class="small muted">${ups ? `On remonte ${ups} fois avec <code>..</code>, puis on redescend.` : "Pas besoin de remonter : la cible est « en dessous » du dossier de départ."} ` +
      `Pour comparer, le chemin absolu serait <code>${esc(absolutePath(target))}</code>.</p>`;
    play(view, box, res);
  }
  show();
})();

/* =========================================================
   Étape 4 : testeur
   ========================================================= */

(function stepTesteur() {
  const box = document.getElementById("testeur-result");
  const input = document.getElementById("testeur-input");
  const startLbl = document.getElementById("testeur-start");
  let start = findByName(ACTIVITE, "fichier7.odp");
  const view = new TreeView(document.getElementById("tree-testeur"), ACTIVITE, n => {
    if (n.isDir) { box.innerHTML = `<div class="verdict ko">Le départ doit être un fichier (celui dans lequel on écrit le chemin).</div>`; return; }
    if (aLaRacine(n)) { box.innerHTML = `<div class="verdict ko">Choisis un fichier de départ rangé dans un dossier (pas directement à la racine).</div>`; return; }
    start = n; view.clearRoute(); mark();
    box.innerHTML = `<p>Nouveau départ : <strong>${esc(n.name)}</strong>, dans ${esc(label(n.parent))}. Écris un chemin puis clique sur « Suivre le chemin ».</p>`;
  });
  function mark() { view.remove("start"); view.add(start, "start"); startLbl.textContent = start.name; }
  mark();

  function run() {
    const res = resolve(ACTIVITE, start.parent, input.value);
    if (!input.value.trim()) { box.innerHTML = `<div class="verdict ko">Écris d'abord un chemin.</div>`; return; }
    box.innerHTML = `<p>${res.absolute ? "Chemin <strong>absolu</strong>" : "Chemin <strong>relatif</strong>"} :</p>` + pathAnimHTML(res.steps) + `<div id="testeur-verdict"></div>`;
    play(view, box, res, () => {
      const v = box.querySelector("#testeur-verdict");
      if (res.error) { view.add(res.steps[res.steps.length - 1].node || ACTIVITE, "bad"); v.innerHTML = `<div class="verdict ko">Ce chemin ne mène nulle part.</div>`; return; }
      view.add(res.node, "good");
      signaler("etape", { etape: "testeur" });
      let extra = "";
      if (res.fuzzy) extra += `<br><span class="small">Attention : sur un vrai serveur, les majuscules et les espaces comptent. Le nom exact est <code>${esc(res.node.name)}</code>.</span>`;
      if (!res.node.isDir) {
        const other = res.absolute ? `relatif depuis ${start.name} : <code>${esc(relativePath(start.parent, res.node))}</code>` : `absolu : <code>${esc(absolutePath(res.node))}</code>`;
        extra += `<br><span class="small">Le même fichier avec un chemin ${other}</span>`;
      }
      v.innerHTML = `<div class="verdict ok">Le chemin mène ${res.node.isDir ? "au dossier" : "au fichier"} ${esc(label(res.node))}.${extra}</div>`;
    });
  }
  document.getElementById("testeur-form").addEventListener("submit", e => { e.preventDefault(); run(); });
  box.addEventListener("click", e => {
    const t = e.target.closest("[data-try]");
    if (t) { input.value = t.dataset.try; run(); }
  });
})();

/* =========================================================
   Étape 5 : exercices
   ========================================================= */

const rnd = n => Math.floor(Math.random() * n);
const pick = a => a[rnd(a.length)];
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; }

function makeQuestion(type, used) {
  const root = type === "html" ? SITE : pick([ACTIVITE, SITE]);
  const fs = files(root);
  const key = q => q.type + q.root.id + ":" + (q.start ? q.start.id : "") + ">" + (q.target ? q.target.id : "") + (q.path || "");
  for (let tries = 0; tries < 60; tries++) {
    let q;
    if (type === "abs") {
      q = { type, root, target: pick(fs) };
    } else if (type === "rel") {
      const a = pick(fs), b = pick(fs);
      if (a === b || aLaRacine(a)) continue;
      if (relativePath(a.parent, b).indexOf("..") < 0 && Math.random() < 0.6) continue; // plus souvent avec des ..
      q = { type, root, start: a, target: b };
    } else if (type === "where") {
      // Dans l'arbre, tous les fichiers sont notés « fichier » et le chemin se
      // termine par « fichier » : l'élève doit suivre les dossiers, le nom ne
      // l'aide pas. La cible est donc le seul fichier de son dossier, et le
      // fichier de départ est rangé au moins deux dossiers sous la racine.
      const r = ACTIVITE, rf = files(r);
      const cibles = rf.filter(f => f.parent.children.filter(c => !c.isDir).length === 1);
      const departs = rf.filter(f => f.depth >= 3);
      const a = pick(departs), b = pick(cibles);
      if (a === b) continue;
      const abs = Math.random() < 0.3;
      const vrai = abs ? absolutePath(b) : relativePath(a.parent, b);
      if (!abs && vrai.indexOf("..") < 0 && Math.random() < 0.7) continue; // plus souvent avec des ..
      q = { type, root: r, start: a, target: b, abs, anonyme: true, path: vrai.replace(/[^/]+$/, "fichier") };
    } else if (type === "kind") {
      const a = pick(fs), b = pick(fs);
      if (a === b) continue;
      const abs = Math.random() < 0.5;
      if (!abs && aLaRacine(a)) continue;
      q = { type, root, start: a, target: b, abs, path: abs ? absolutePath(b) : relativePath(a.parent, b) };
    } else if (type === "html") {
      const pages = fs.filter(f => f.name.endsWith(".html") && !aLaRacine(f));
      const res = fs.filter(f => /\.(png|jpg|css)$/.test(f.name));
      const a = pick(pages), b = pick(res);
      q = { type, root, start: a, target: b };
    }
    if (used.has(key(q))) continue;
    used.add(key(q));
    return q;
  }
  return null;
}

function newSeries() {
  const used = new Set();
  const qs = [
    { type: "rel", root: ACTIVITE, start: findByName(ACTIVITE, "fichier7.odp"), target: findByName(ACTIVITE, "fichier5.svg"), fromActivity: "question 3" },
    { type: "abs", root: ACTIVITE, target: findByName(ACTIVITE, "fichier6.html"), fromActivity: "question 4" },
  ];
  const types = shuffle(["abs", "rel", "rel", "where", "where", "kind", "html", "html"]);
  types.forEach(t => { const q = makeQuestion(t, used); if (q) qs.push(q); });
  return qs;
}

(function stepExos() {
  const box = document.getElementById("exo");
  const prog = document.getElementById("exo-progress");
  const scoreEl = document.getElementById("exo-score");
  let qs, idx, score, mistakes;

  function start() { qs = newSeries(); idx = 0; score = 0; mistakes = []; ask(); }

  function header(q) {
    const names = { abs: "Chemin absolu", rel: "Chemin relatif", where: "Où mène ce chemin ?", kind: "Absolu ou relatif ?", html: "Chemin dans une page web" };
    const from = q.fromActivity ? ` · activité 1, ${q.fromActivity}` : "";
    return `<p class="qtype">${names[q.type]}${from}</p>`;
  }

  function ask() {
    prog.textContent = `Question ${idx + 1} / ${qs.length}`;
    scoreEl.textContent = `Score : ${score}`;
    const q = qs[idx];
    let html = header(q);
    if (q.type === "abs") {
      html += `<p class="question">Donne le chemin <strong>absolu</strong> permettant d'atteindre le fichier <span class="tag target">${esc(q.target.name)}</span>.</p>`;
    } else if (q.type === "rel") {
      html += `<p class="question">Le contenu du fichier <span class="tag start">${esc(q.start.name)}</span> utilise le fichier <span class="tag target">${esc(q.target.name)}</span>. Donne le chemin <strong>relatif</strong> à écrire dans ${esc(q.start.name)} pour atteindre ${esc(q.target.name)}.</p>`;
    } else if (q.type === "html") {
      const isCss = q.target.name.endsWith(".css");
      const code = isCss ? `&lt;link rel="stylesheet" href="<strong>?</strong>"&gt;` : `&lt;img src="<strong>?</strong>" alt="..."&gt;`;
      html += `<p class="question">Dans la page <span class="tag start">${esc(q.start.name)}</span>, on veut ${isCss ? "utiliser la feuille de style" : "afficher l'image"} <span class="tag target">${esc(q.target.name)}</span>. Complète la balise avec un chemin <strong>relatif</strong> :</p><pre>${code}</pre>`;
    } else if (q.type === "where") {
      html += `<p class="question">${q.abs ? "Le chemin" : `Dans le fichier de <span class="tag start">départ</span> (en vert dans l'arbre), le chemin`} <code>${esc(q.path)}</code> mène à quel fichier ? <strong>Clique sur ce fichier dans l'arbre.</strong></p>` +
        `<p class="small muted">Tous les fichiers sont notés « fichier » : suis les dossiers un par un.</p>`;
    } else if (q.type === "kind") {
      html += `<p class="question">Le chemin <code>${esc(q.path)}</code> est-il un chemin absolu ou un chemin relatif ?</p>`;
    }
    html += `<div class="tree-box" id="exo-tree"></div>`;
    if (q.type === "abs" || q.type === "rel" || q.type === "html") {
      html += `<form class="pathform" id="exo-form" autocomplete="off"><label for="exo-input">Ta réponse :</label><div class="row">` +
        `<input id="exo-input" type="text" spellcheck="false" autocapitalize="off" autocorrect="off"><button class="btn" type="submit">Valider</button></div></form>`;
    } else if (q.type === "kind") {
      html += `<div class="choices"><button class="btn" data-k="abs">Absolu</button><button class="btn" data-k="rel">Relatif</button></div>`;
    }
    html += `<div id="exo-feedback" aria-live="polite"></div>`;
    box.innerHTML = html;

    let answered = false;
    const view = new TreeView(document.getElementById("exo-tree"), q.root, q.type === "where" ? n => {
      if (answered) return;
      if (n.isDir) { feedback(`<div class="verdict ko">Clique sur un <strong>fichier</strong>, pas sur un dossier.</div>`, false, true); return; }
      answered = true;
      view.add(n, n === q.target ? "good" : "bad");
      correct(n === q.target, n === q.target ? "Bravo, c'est bien ce fichier." : `Non : ce n'est pas ce fichier.`, view);
    } : null, !!q.anonyme);
    if (q.start && q.type !== "kind") view.add(q.start, "start");
    if (q.type === "abs" || q.type === "rel" || q.type === "html") view.add(q.target, "target");

    const form = document.getElementById("exo-form");
    if (form) {
      const input = document.getElementById("exo-input");
      input.focus({ preventScroll: true });
      form.addEventListener("submit", e => {
        e.preventDefault();
        if (answered) return;
        const v = input.value;
        if (!v.trim()) { feedback(`<div class="verdict ko">Écris d'abord ta réponse.</div>`, false, true); return; }
        answered = true;
        input.disabled = true;
        form.querySelector("button").disabled = true;
        checkText(q, v, view);
      });
    }
    box.querySelectorAll("[data-k]").forEach(b => b.addEventListener("click", () => {
      if (answered) return;
      answered = true;
      box.querySelectorAll("[data-k]").forEach(x => x.disabled = true);
      const ok = (b.dataset.k === "abs") === q.abs;
      const why = q.abs ? "Il commence par <code>/</code> : il part de la racine, c'est un chemin <strong>absolu</strong>."
                        : "Il ne commence pas par <code>/</code> : il part du dossier du fichier qui l'utilise, c'est un chemin <strong>relatif</strong>.";
      correct(ok, (ok ? "Exact ! " : "Non. ") + why, view, true);
    }));
  }

  function checkText(q, v, view) {
    const wantAbs = q.type === "abs";
    const startDir = q.start ? q.start.parent : q.root;
    const ideal = wantAbs ? absolutePath(q.target) : relativePath(startDir, q.target);
    const t = v.trim();
    let ok = false, msg = "";
    if (wantAbs && !t.startsWith("/")) msg = "Un chemin absolu commence toujours par <code>/</code> (la racine).";
    else if (!wantAbs && t.startsWith("/")) msg = "Ta réponse commence par <code>/</code> : c'est un chemin absolu. On demandait un chemin relatif, qui part du dossier du fichier de départ.";
    else {
      const res = resolve(q.root, startDir, t);
      if (res.error) msg = esc(res.error);
      else if (res.node !== q.target) msg = `Ton chemin mène à <strong>${esc(label(res.node))}</strong>, pas à ${esc(q.target.name)}.`;
      else {
        ok = true;
        msg = "Bravo, ton chemin mène bien au bon fichier.";
        const n = s => s.split("/").filter(x => x && x !== ".").length;
        if (n(t) > n(ideal)) msg += ` Il existe plus court : <code>${esc(ideal)}</code>.`;
        if (res.fuzzy) msg += ` <span class="small">Attention aux majuscules et aux espaces : sur un vrai serveur, il faut écrire exactement <code>${esc(ideal)}</code>.</span>`;
      }
    }
    correct(ok, msg, view, false, ideal, wantAbs);
  }

  function correct(ok, msg, view, noAnim, ideal, wantAbs) {
    const q = qs[idx];
    if (ok) score++; else mistakes.push(q);
    scoreEl.textContent = `Score : ${score}`;
    let html = `<div class="verdict ${ok ? "ok" : "ko"}">${ok ? "✔ " : "✘ "}${msg}</div>`;
    const showPath = !noAnim && q.type !== "kind";
    let res = null;
    if (showPath) {
      const startDir = q.start ? q.start.parent : q.root;
      const abs = q.type === "abs" || (q.type === "where" && q.abs);
      const r = idealSteps(q.root, startDir, q.target, abs);
      res = r.res;
      if (q.anonyme) {
        const der = res.steps[res.steps.length - 1];
        res = { ...res, steps: res.steps.slice(0, -1).concat({ ...der, seg: "fichier", text: "On arrive sur le fichier." }) };
      }
      html += `<p class="small">Correction, ${abs ? "chemin absolu" : "chemin relatif"} :</p>` + pathAnimHTML(res.steps);
    }
    html += `<div class="next"><button class="btn" id="exo-next">${idx + 1 < qs.length ? "Question suivante →" : "Voir mon score"}</button></div>`;
    const fb = document.getElementById("exo-feedback");
    fb.innerHTML = html;
    if (res) { view.remove("good"); view.remove("bad"); play(view, fb, res, () => view.add(q.target, "good")); }
    document.getElementById("exo-next").addEventListener("click", () => { idx++; idx < qs.length ? ask() : finish(); });
    document.getElementById("exo-next").focus({ preventScroll: true });
  }

  function feedback(html) { document.getElementById("exo-feedback").innerHTML = html; }

  function describe(q) {
    switch (q.type) {
      case "abs": return `Chemin absolu de ${q.target.name} : <code>${esc(absolutePath(q.target))}</code>`;
      case "rel": case "html": return `De ${q.start.name} vers ${q.target.name} : <code>${esc(relativePath(q.start.parent, q.target))}</code>`;
      case "where": return `<code>${esc(q.path)}</code> ${q.abs ? "" : "depuis " + q.start.name + " "}mène au fichier ${q.target.name}`;
      case "kind": return `<code>${esc(q.path)}</code> est ${q.abs ? "absolu (commence par /)" : "relatif (pas de / au début)"}`;
    }
  }

  function finish() {
    prog.textContent = "Série terminée";
    const pct = score / qs.length;
    signaler("serie", { score, total: qs.length });
    const word = pct === 1 ? "Parfait !" : pct >= 0.8 ? "Très bien !" : pct >= 0.5 ? "Pas mal, continue à t'entraîner." : "Revois les étapes 2 et 3, puis réessaie.";
    box.innerHTML = `<div class="final"><p class="qtype">Ton score</p><p class="big">${score} / ${qs.length}</p><p>${word}</p>` +
      (mistakes.length ? `<p class="small muted">À revoir :</p><ul class="recap small">${mistakes.map(q => `<li>${describe(q)}</li>`).join("")}</ul>` : "") +
      `<p style="margin-top:1.2rem"><button class="btn" id="exo-again">Nouvelle série</button></p></div>`;
    document.getElementById("exo-again").addEventListener("click", start);
  }

  start();
})();

/* Reprendre à la dernière étape ouverte */
try {
  const s = localStorage.getItem("snt-chemins-step");
  if (s && document.getElementById("step-" + s)) goto(s);
} catch (e) { /* stockage indisponible */ }

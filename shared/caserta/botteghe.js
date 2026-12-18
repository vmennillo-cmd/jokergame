// Tre botteghe inventate, con le insegne di assets/insegne: non sono esercizi reali e non entrano fra i nomi della mappa.
// Occupano una campata di facciate che il percorso guarda di fronte, ad almeno 14 m dalle insegne vere.
import * as THREE from '../three.module.min.js';
import { hash, pick, texture, merge, box, paint } from './kit.js?v=14';

// at = centro della campata sul muro. Via Verdi angolo viale della Libertà (129 m di pista), angolo via Battisti (191 m), via Renella (960 m)
const SHOPS = [
  { name: 'barbone', at: [-1205.3, -661.2], frame: '#16294c', goods: caffe },
  { name: 'pizza', at: [-1146.8, -660.7], frame: '#8f2721', goods: pizzeria },
  { name: 'canino', at: [-378.3, -662], frame: '#183b32', goods: pastificio },
];
const SIGN = [3.6, 0.9]; // larghezza e altezza delle insegne in metri, nelle proporzioni dei file (4:1)
export const shopSigns = SHOPS.map((s) => ({ x: s.at[0], y: s.at[1], w: SIGN[0] })); // per non appendere altro lì sopra

export function markShops(CITY, segDist) {
  for (const s of SHOPS) { const b = CITY.bld.find((q) => q.p.some((a, i) => segDist(...s.at, a, q.p[(i + 1) % q.p.length]) < 0.4)); if (b && !b.shops?.includes(s)) (b.shops ||= []).push(s); }
}
export function shopKinds(pool) {
  for (const s of SHOPS) {
    pool.kind('vetrina-' + s.name, new THREE.PlaneGeometry(3, 2.4).translate(0, 1.2, 0.035), new THREE.MeshLambertMaterial({ map: texture(480, 384, (g) => front(g, s), { repeat: false, anisotropy: 8 }) }));
    const face = new THREE.MeshBasicMaterial({ visible: false, transparent: true }); // finché il file non arriva resta il cassonetto
    new THREE.TextureLoader().load(new URL(`../../assets/insegne/${s.name}.png`, import.meta.url).href, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; face.map = t; face.visible = true; face.needsUpdate = true; });
    pool.kind('insegna-' + s.name, new THREE.PlaneGeometry(...SIGN).translate(0, 2.84, 0.175), face);
  }
  // legno e pietra in rilievo: montanti, traversa, davanzale e soglia
  pool.kind('telaio', merge([...[-1.5, 0.5, 1.5].map((x) => [box(x === 0.5 ? 0.08 : 0.16, 2.4, 0.1, x, 1.2, 0.05), 0xffffff]), [box(3.16, 0.1, 0.12, 0, 2.37, 0.06), 0xffffff], [box(1.95, 0.36, 0.09, -0.48, 0.2, 0.045), 0xe9e9e9], [box(2.02, 0.06, 0.2, -0.48, 0.42, 0.1), 0xffffff]]), paint());
  pool.kind('soglia', merge([[box(1, 0.05, 0.4, 0, 0.025, 0.2), 0xb9b3a6]]), paint());
  pool.kind('cassonetto', merge([[box(SIGN[0] + 0.06, SIGN[1] + 0.06, 0.12, 0, 2.84, 0.11), 0xffffff]]), paint());
}
// put(nome, posto lungo il muro, quota, distanza dal muro, scala x, y, z, colore) è quello di facades.js; len = lunghezza del muro
export function shopfront(shop, put, at, len) {
  const tint = new THREE.Color(shop.frame).getHex(), s = Math.max(SIGN[0] / 2 + 0.03, Math.min(len - SIGN[0] / 2 - 0.03, at)); // l'insegna non sporge dallo spigolo
  put('vetrina-' + shop.name, at, 0, 0); put('telaio', at, 0, 0, 1, 1, 1, tint); put('soglia', at + 1, 0, 0);
  put('cassonetto', s, 0, 0, 1, 1, 1, tint); put('insegna-' + shop.name, s, 0, 0);
}

// 160 px per metro: vetrina a sinistra, porta a vetri a destra
function front(g, { frame, goods }) {
  g.fillStyle = frame; g.fillRect(0, 0, 480, 384);
  const room = (x, y, w, h) => { const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, '#8a6a47'); q.addColorStop(0.5, '#5b4230'); q.addColorStop(1, '#2b1e16'); g.fillStyle = q; g.fillRect(x, y, w, h); };
  g.save(); g.beginPath(); g.rect(16, 14, 296, 296); g.clip(); room(16, 14, 296, 296);
  for (const x of [80, 164, 248]) { const q = g.createRadialGradient(x, 34, 2, x, 34, 60); q.addColorStop(0, 'rgba(255,232,170,.95)'); q.addColorStop(0.2, 'rgba(255,214,140,.4)'); q.addColorStop(1, 'rgba(255,200,120,0)'); g.fillStyle = q; g.fillRect(x - 60, 14, 120, 90); }
  goods(g); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(16, 14, 296, 7); shine(g, 16, 14, 296, 296); g.restore();
  room(336, 14, 128, 362); shine(g, 336, 14, 128, 362); g.fillStyle = frame; g.fillRect(336, 14, 128, 9); g.fillRect(336, 14, 10, 362); g.fillRect(454, 14, 10, 362); g.fillRect(336, 326, 128, 50); g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(350, 334, 100, 2);
  g.fillStyle = '#cfae5c'; g.fillRect(352, 168, 5, 70);
  // vetrofania ad altezza di cane: qui si entra in compagnia
  g.fillStyle = '#f6f1e4'; g.beginPath(); g.arc(405, 282, 21, 0, 7); g.fill(); g.fillStyle = frame; g.beginPath(); g.ellipse(405, 289, 8.5, 7, 0, 0, 7); g.fill(); for (const [x, y] of [[393, 279], [400.5, 272], [409.5, 272], [417, 279]]) { g.beginPath(); g.ellipse(x, y, 3.2, 4.2, 0, 0, 7); g.fill(); }
}
function shine(g, x, y, w, h) { g.fillStyle = 'rgba(222,236,242,.13)'; for (const [o, t] of [[0.18, 0.2], [0.46, 0.07]]) { g.beginPath(); g.moveTo(x + w * (o + 0.25), y); g.lineTo(x + w * (o + 0.25 + t), y); g.lineTo(x + w * (o + t - 0.12), y + h); g.lineTo(x + w * (o - 0.12), y + h); g.fill(); } }
const shelf = (g, y) => { g.fillStyle = '#b98f57'; g.fillRect(16, y, 296, 5); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(16, y + 5, 296, 4); };
const disc = (g, x, y, r, c, k = 0.42) => { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r, r * k, 0, 0, 7); g.fill(); };

function caffe(g) { // bottiglie, macchina del caffè, cornetti e biscotti a forma di osso
  shelf(g, 128); for (let k = 0; k < 17; k++) { const h = 34 + hash(k, 3) * 20, x = 26 + k * 17; g.fillStyle = pick(['#7a3b2a', '#2f5b45', '#c99a3f', '#3b4f63', '#8d2f2c'], hash(k, 9)); g.fillRect(x, 128 - h * 0.7, 11, h * 0.7); g.fillRect(x + 3.5, 128 - h, 4, h * 0.4); g.fillStyle = 'rgba(245,236,214,.8)'; g.fillRect(x + 1, 128 - h * 0.45, 9, 8); }
  g.fillStyle = '#8f989d'; g.fillRect(62, 150, 150, 14); g.fillStyle = '#cfd5d8'; g.beginPath(); g.roundRect(56, 160, 162, 52, 8); g.fill(); g.fillStyle = '#30363a'; for (const x of [84, 128, 172]) { g.fillRect(x, 188, 22, 9); g.fillRect(x + 8, 197, 5, 8); } g.fillStyle = '#a7402f'; g.fillRect(56, 172, 162, 6); g.fillStyle = '#aab2b6'; g.fillRect(50, 226, 174, 9);
  g.fillStyle = '#f5f1e6'; for (let k = 0; k < 7; k++) g.fillRect(66 + k * 20, 140, 13, 10); for (const x of [88, 132, 176]) { g.fillRect(x, 213, 14, 12); } for (let k = 0; k < 3; k++) { g.fillRect(244, 214 - k * 13, 26, 11); g.fillRect(276, 214 - k * 13, 22, 11); }
  shelf(g, 235); g.fillStyle = '#d9d2c0'; g.fillRect(28, 296, 128, 6); g.fillRect(174, 296, 128, 6); g.lineCap = 'round';
  for (let k = 0; k < 7; k++) { const x = 44 + (k % 4) * 30 + (k > 3 ? 15 : 0), y = k > 3 ? 270 : 290; g.strokeStyle = '#c47f2c'; g.lineWidth = 11; g.beginPath(); g.arc(x, y + 3, 10, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); g.strokeStyle = '#e8b460'; g.lineWidth = 3; g.beginPath(); g.arc(x, y + 1, 10, Math.PI * 1.2, Math.PI * 1.7); g.stroke(); }
  for (let k = 0; k < 6; k++) { const x = 196 + (k % 3) * 36 + (k > 2 ? 14 : 0), y = k > 2 ? 272 : 289; g.fillStyle = k % 2 ? '#e9cf98' : '#dcb878'; g.fillRect(x - 9, y - 3.5, 18, 7); for (const [a, b] of [[-10, -4], [-10, 4], [10, -4], [10, 4]]) { g.beginPath(); g.arc(x + a, y + b, 4.8, 0, 7); g.fill(); } }
}
function pizzeria(g) { // forno acceso, cartoni impilati, tre pizze: dell'ultima resta solo il bordo
  g.fillStyle = '#8c5138'; g.fillRect(16, 70, 296, 170); for (let r = 0; r < 12; r++) for (let c = 0; c < 11; c++) { g.fillStyle = pick(['#a5634a', '#96563d', '#b06f52', '#8a4d36'], hash(r, c)); g.fillRect(16 + c * 28 - (r % 2) * 14, 71 + r * 14, 26, 12); }
  const q = g.createRadialGradient(118, 214, 6, 118, 206, 78); q.addColorStop(0, '#ffe08a'); q.addColorStop(0.35, '#f28a2b'); q.addColorStop(0.75, '#8c2a10'); q.addColorStop(1, '#2a0e07'); g.fillStyle = '#d8c3a5'; g.beginPath(); g.arc(118, 222, 84, Math.PI, 0); g.fill(); g.fillStyle = q; g.beginPath(); g.arc(118, 222, 66, Math.PI, 0); g.fill();
  g.strokeStyle = '#4b2a1a'; g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(88, 216); g.lineTo(132, 208); g.moveTo(104, 206); g.lineTo(148, 216); g.stroke(); g.fillStyle = '#cbb491'; g.fillRect(26, 222, 184, 12);
  for (let k = 0; k < 9; k++) { g.fillStyle = k % 2 ? '#efe9db' : '#e2dac8'; g.fillRect(226 + hash(k, 5) * 4, 224 - k * 13, 70, 12); g.fillStyle = '#b3402f'; g.fillRect(250, 228 - k * 13, 22, 4); }
  shelf(g, 235);
  [[66, 1], [162, 1], [258, 0]].forEach(([x, whole], i) => { disc(g, x, 296, 46, '#e9e4d6'); disc(g, x, 288, 41, '#c98539'); disc(g, x, 286, 39, '#e3a758'); if (whole) { disc(g, x, 287, 31, '#c8402a'); for (let k = 0; k < 7; k++) { const a = k * 0.9 + i, r = 8 + hash(k, i) * 17; disc(g, x + Math.cos(a) * r, 287 + Math.sin(a) * r * 0.42, 6, '#f7efdc'); } for (let k = 0; k < 3; k++) disc(g, x - 12 + k * 12, 284 + (k % 2) * 6, 4, '#3f7d3c'); } else disc(g, x, 288, 30, '#e9e4d6'); });
}
function pastificio(g) { // spaghetti ad asciugare, pacchi in carta azzurra, barattoli e paccheri
  g.fillStyle = '#7a5a3a'; g.fillRect(16, 44, 296, 5); g.lineWidth = 2.3; for (let x = 24; x < 306; x += 3.6) { g.strokeStyle = pick(['#e8bf62', '#d9a945', '#f0cd7c'], hash(Math.round(x * 5), 2)); g.beginPath(); g.moveTo(x, 45); g.lineTo(x + hash(Math.round(x * 5), 4) * 2 - 1, 108 + hash(Math.round(x * 5), 6) * 16); g.stroke(); }
  shelf(g, 184); for (let k = 0; k < 9; k++) { const x = 25 + k * 31.5; g.fillStyle = k % 3 === 1 ? '#34608f' : '#3f72a8'; g.fillRect(x, 136, 27, 48); g.fillStyle = 'rgba(0,0,0,.18)'; g.fillRect(x + 22, 136, 5, 48); g.fillStyle = '#f2e8cf'; g.fillRect(x + 4, 150, 16, 18); g.fillStyle = '#a8432f'; g.fillRect(x + 7, 156, 10, 3); }
  shelf(g, 246); for (let k = 0; k < 8; k++) { const x = 26 + k * 35; g.fillStyle = pick(['#e0ae4b', '#cf8f3a', '#e9c877', '#b9653a'], hash(k, 8)); g.fillRect(x + 2, 206 + hash(k, 1) * 8, 24, 38 - hash(k, 1) * 8); for (let n = 0; n < 16; n++) { g.fillStyle = n % 2 ? 'rgba(255,240,200,.55)' : 'rgba(90,50,15,.3)'; g.fillRect(x + 4 + hash(n, k) * 19, 215 + hash(n, k + 20) * 27, 3.5, 2); } g.strokeStyle = 'rgba(235,245,245,.65)'; g.lineWidth = 1.6; g.strokeRect(x, 200, 28, 45); g.fillStyle = '#8c6b45'; g.fillRect(x, 194, 28, 7); }
  for (let c = 0; c < 3; c++) { const x = 24 + c * 98; g.fillStyle = '#a27a4a'; g.fillRect(x, 284, 88, 26); for (let k = 0; k < 18; k++) { const a = x + 8 + (k % 9) * 9, b = 282 - Math.floor(k / 9) * 8 + hash(k, c) * 3; g.fillStyle = pick(['#e6b95f', '#dba848', '#f0cf86'], hash(k, c + 30)); g.beginPath(); g.ellipse(a, b, 6, 5, 0, 0, 7); g.fill(); g.fillStyle = '#8a5a24'; g.beginPath(); g.ellipse(a, b, 2.8, 2.3, 0, 0, 7); g.fill(); } g.fillStyle = '#8a6238'; g.fillRect(x, 292, 88, 3); }
}

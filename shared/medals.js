// Medaglie e record comuni a giochi e home. Soglie in secondi (tempo massimo per la medaglia), tarate col pilota automatico:
// corsa: schivando 194-208 s, senza schivare 223-231 s; odori: freccia sempre accesa 76-89 s, annusando appena si può 94-130 s.
export const MEDAL = [['Oro', '#e3b23c'], ['Argento', '#c3c7cc'], ['Bronzo', '#c07a43']];
export const LIMITS = { corsa: [215, 245, 280], odori: [110, 160, 220] };
export const KEYS = { riporto: 'joker.riporto.best', raccolta: 'joker.raccolta12.best', corsa: 'joker.corsa5.best', odori: 'joker.odori.best' };

// [nome, colore, soglia] per il gioco; medalFor restituisce l'indice 0-2 o -1
export const medals = (game) => LIMITS[game].map((s, i) => [MEDAL[i][0], MEDAL[i][1], s]);
export const medalFor = (game, time) => LIMITS[game].findIndex((s) => time <= s);

export function getBest(game) { try { return Number(localStorage.getItem(KEYS[game])) || 0; } catch (e) { return 0; } }
export function setBest(game, v) { try { localStorage.setItem(KEYS[game], String(v)); } catch (e) { /* senza memoria non c'è record */ } }

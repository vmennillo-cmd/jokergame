# Note per Claude

Rispondi a Vincenzo in italiano, in modo diretto e operativo.

## Cos'è
Cinque giochi con lo stesso Joker, gli stessi comandi e la stessa città. Fatti: Riporto, Passeggiata a Caserta, Raccolta a Caserta (passeggiata con raccolta), Corsa a Caserta (a tempo, con porte e ostacoli, al massimo 5 minuti), Caccia agli odori. Fatta anche la home (Joker 3D, giochi con durata e record). Da fare, in ordine: modelli veri (Meshy), luoghi riconoscibili, realismo.

Regola: prima tutti i giochi in versione semplice, poi la rifinitura tutta insieme.

## Avvio in locale
`npm start` (oppure `node serve.js [cartella] [porta]`) e apri http://localhost:8000. Python non è installato su questo PC: usare Node.

## Convenzioni del codice
- Moduli ES senza build. Ogni gioco è una cartella con `index.html`; importa da `../../shared/` e usa `shared/ui.css`.
- Codice comune in `shared/`: `createStage(canvas, { fog, far })` (renderer, luci, `follow(x, z)` per l'ombra), `createControls(canvas, stick, knob)` (`inp`, `read()`), `createWalker(camera, { dist, height, look })` (`steer`, `follow`, `face`, `heading`, `camYaw`, `speed`, `turn`), `buildCity(scene, CITY)` in `city3d.js` (`blocked`, `streetAt`, `placeAt`, `drawMap(ctx, x, y, heading, marks)`, `box`).
- `shared/medals.js`: soglie delle medaglie (`LIMITS`), chiavi dei record (`KEYS`), `medals(gioco)`, `medalFor`, `getBest`/`setBest`. Home e giochi le leggono da lì.
- Schede di inizio e fine: pulsante `.go` più link `.menu` alla home, dentro `.acts` (stili in `shared/ui.css`).
- `createJoker()` in `shared/joker.js`: `joker.update(dt, { speed, sit, turn, pant, calm, ears })`, `joker.group`, `joker.head`. Il renderer deve avere `antialias: true`.
- Comandi: joystick che compare dove si tocca, frecce/WASD; movimento relativo alla camera; camera che ruota dietro a Joker.
- Città: x = est, y = nord in metri, origine lat 41.075 lon 14.345; nel mondo 3D Z = -y. `shared/city.js` ha `roads`, `bld`, `route`, `trees`, `walls`, `green`, `cross`, `places`, `box`.
- Ogni gioco espone `window.__g` (step, inp, st) per provarlo con un pilota automatico senza disegnare ogni fotogramma.

## Da sapere
- Lo script che ha prodotto `city.js` dai file in `data/` non è nel repo: va riscritto se serve rigenerare la città (ritaglio a x[-1560,1100] y[-1150,900], percorso per punti di passaggio sulle vie della pista 3).
- `CITY.route` ha tre vicoli ciechi di pochi metri (va e torna): la Corsa li toglie prima di usarlo; chi segue il percorso col pilota deve fare lo stesso.
- La Corsa usa solo i primi 1575 m della pista (piazza Garibaldi → piazza Andolfato), Joker a 8 m/s, limite 5:00: ogni gioco deve durare al massimo 5 minuti.
- Raccolta: 12 ossi nei primi 1300 m della pista, Joker a 7 m/s, limite 5:00; il pilota automatico li prende tutti in 170-177 s.
- Medaglie della Corsa tarate col pilota automatico (segue la pista con 7 m di anticipo e schiva): 194-208 s schivando, 223-231 s senza. Se cambiano percorso, velocità o ostacoli, ritararle.
- Caccia agli odori: griglia di 2 m attorno alla partenza (440 m di lato) con le celle libere e la distanza a piedi dall'odore; serve al naso, alla freccia di Annusa e al pilota. Una cella è libera solo se lo sono anche i 4 punti a 1 m dal centro, se no Joker resta incastrato negli spigoli.
- Il tracciato è 3,7 km ricostruiti dai nomi delle vie, contro i 4,9 dichiarati.
- Mai provato su un telefono vero: la Passeggiata disegna circa 600 mila triangoli.
- Attribuzione obbligatoria: © OpenStreetMap contributors.

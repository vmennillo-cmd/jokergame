# Note per Claude

Rispondi a Vincenzo in italiano, in modo diretto e operativo.

## Cos'è
Cinque giochi con lo stesso Joker, gli stessi comandi e la stessa città. Fatti: Riporto, Passeggiata a Caserta. Da fare, in ordine: passeggiata con raccolta, corsa a tempo, caccia agli odori, home e schermate, modelli veri (Meshy), luoghi riconoscibili, realismo.

Regola: prima tutti i giochi in versione semplice, poi la rifinitura tutta insieme.

## Avvio in locale
`npm start` (oppure `node serve.js [cartella] [porta]`) e apri http://localhost:8000. Python non è installato su questo PC: usare Node.

## Convenzioni del codice
- Moduli ES senza build. Ogni gioco è una cartella con `index.html`; importa da `../../shared/`.
- `createJoker()` in `shared/joker.js`: `joker.update(dt, { speed, sit, turn, pant, calm, ears })`, `joker.group`, `joker.head`. Il renderer deve avere `antialias: true`.
- Comandi: joystick che compare dove si tocca, frecce/WASD; movimento relativo alla camera; camera che ruota dietro a Joker.
- Città: x = est, y = nord in metri, origine lat 41.075 lon 14.345; nel mondo 3D Z = -y. `city.js` ha `roads`, `bld`, `route`, `trees`, `walls`, `green`, `cross`, `places`, `box`.
- Ogni gioco espone `window.__g` (step, inp, st) per provarlo con un pilota automatico senza disegnare ogni fotogramma.
- Codice duplicato tra i due giochi (comandi, camera, scena) da spostare in `shared/` quando si fa il gioco 3.

## Da sapere
- Lo script che ha prodotto `city.js` dai file in `data/` non è nel repo: va riscritto se serve rigenerare la città (ritaglio a x[-1560,1100] y[-1150,900], percorso per punti di passaggio sulle vie della pista 3).
- Il tracciato è 3,7 km ricostruiti dai nomi delle vie, contro i 4,9 dichiarati.
- Mai provato su un telefono vero: la Passeggiata disegna circa 600 mila triangoli.
- Attribuzione obbligatoria: © OpenStreetMap contributors.

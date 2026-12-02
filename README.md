# Giochi di Joker

Giochi 3D da browser con Joker, il cane di Vincenzo, ambientati a Caserta. Three.js, nessuna installazione: si gioca da un link, su telefono e PC.

## Avvio in locale

Serve Node.js (nessuna dipendenza da installare):

```bash
npm start
```

oppure `node serve.js`. Poi apri http://localhost:8000 . Serve un server perché i giochi caricano moduli JavaScript. Per un'altra porta: `node serve.js . 8080`.

## Struttura

- `index.html` — home: Joker in 3D e l'elenco dei giochi con durata, record e medaglia.
- `shared/` — codice comune a tutti i giochi:
  - `joker.js` — il modello di Joker costruito a codice, con animazioni. `three.module.min.js` — three.js r170.
  - `stage.js` (renderer, luci, camera), `controls.js` (joystick e tastiera), `walker.js` (andatura di Joker e camera che lo segue), `ui.css` (stile comune), `medals.js` (medaglie e record).
  - `city.js` — la città già elaborata dai dati OpenStreetMap; `city3d.js` la costruisce in 3D e disegna la mappa.
- `games/riporto/` — gioco 1: riporto nel prato.
- `games/passeggiata/` — gioco 2: passeggiata libera sulla pista ciclabile Caserta est – Macrico.
- `games/raccolta/` — gioco 3: raccogliere 12 ossi nei primi 1,3 km della pista ciclabile, massimo 5 minuti, con record.
- `games/corsa/` — gioco 4: corsa a tempo (massimo 5 minuti) da piazza Garibaldi a piazza Andolfato, con porte da non saltare, ostacoli e medaglie.
- `games/odori/` — gioco 5: caccia a 5 odori nascosti nel quartiere della stazione, col naso caldo/freddo e il fiuto.
- `modello/` — anteprima di Joker con confronto foto e cursori del muso.
- `data/` — dati grezzi OpenStreetMap da cui è stata ricavata `shared/city.js`.
- `serve.js` — server statico per l'avvio in locale (`npm start`).

## Stato e prossimi passi

Vedi `CLAUDE.md` e il documento "Giochi di Joker — stato del progetto".

Dati cartografici © OpenStreetMap contributors (ODbL).

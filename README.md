# Giochi di Joker

Giochi 3D da browser con Joker, il cane di Vincenzo, ambientati a Caserta. Three.js, nessuna installazione: si gioca da un link, su telefono e PC.

## Avvio in locale

Serve Node.js (nessuna dipendenza da installare):

```bash
npm start
```

oppure `node serve.js`. Poi apri http://localhost:8000 . Serve un server perché i giochi caricano moduli JavaScript. Per un'altra porta: `node serve.js . 8080`.

## Struttura

- `index.html` — elenco provvisorio dei giochi (la vera home è da fare).
- `shared/joker.js` — il modello di Joker costruito a codice, con animazioni. `shared/three.module.min.js` — three.js r170.
- `games/riporto/` — gioco 1: riporto nel prato.
- `games/passeggiata/` — gioco 2: passeggiata libera sulla pista ciclabile Caserta est – Macrico. `city.js` contiene la città già elaborata.
- `modello/` — anteprima di Joker con confronto foto e cursori del muso.
- `data/` — dati grezzi OpenStreetMap da cui è stata ricavata `city.js`.
- `serve.js` — server statico per l'avvio in locale (`npm start`).

## Stato e prossimi passi

Vedi `CLAUDE.md` e il documento "Giochi di Joker — stato del progetto".

Dati cartografici © OpenStreetMap contributors (ODbL).

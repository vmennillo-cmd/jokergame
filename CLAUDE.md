# Note per Claude

Rispondi a Vincenzo in italiano, in modo diretto e operativo.

## Incarico di Claude Code · Caserta

[Issue #1 · Realismo di Caserta e delle quattro modalità urbane](https://github.com/vmennillo-cmd/jokergame/issues/1) contiene obiettivi e prove di accettazione. Lavora sul ramo `claude/caserta-realismo`. Parti da Piazza Garibaldi e via Verdi, poi estendi il lavoro al percorso e al quartiere della Caccia agli odori. Apri una PR verso `main` collegata alla issue.

- **Claude Code** cura la città in `shared/city3d.js`, gli eventuali nuovi moduli e asset in `shared/caserta/` e `assets/caserta/`, la passeggiata urbana in `games/passeggiata/caserta.html` e i giochi in `games/raccolta/`, `games/corsa/` e `games/odori/`.
- **Codex** cura Joker, animazioni, lago, fauna, Riporto, home, moduli comuni e pubblicazione. Per modifiche che coinvolgono entrambi, coordiniamoci nella issue. La città importa già gli alberi da `games/passeggiata/trees.js`.

## Aggiornamenti dopo `80fc1f3`

- `cf5ea80` ha introdotto Joker 4, gli oggetti GLB, Riporto al parco e il Lago delle Ginestre. La passeggiata al lago è la destinazione principale.
- `51949ca` ha introdotto il menu per giocatori con i cinque giochi, pausa e impostazioni persistenti. Gli strumenti di sviluppo e i download restano fuori dal menu. Joker ha 11 animazioni. Si può tenere il joystick premuto e usare i pulsanti con un secondo dito. In Corsa il salto permette di superare coni e pozzanghere. In città sono già cambiati alberi, trama stradale e camera.
- `fe9cecf` ha aggiunto al lago tre luci, ombre animate, andatura sincronizzata con la distanza, impronte, suoni, acqua bassa e germani. I nuovi parametri di animazione sono facoltativi. Le prove touch sono state eseguite in Chromium con emulazione mobile.
- Al lago è arrivata Luna. `games/passeggiata/companion.js` gestisce incontro e movimento. `assets/luna.glb` contiene anche la clip Invito, che la passeggiata riusa sullo scheletro di Joker. Le orecchie seguono fase e sterzata. I parametri precedenti di `createJoker()` restano compatibili. La città non deve caricare Luna. Prove con `node --test tests/luna.test.mjs` su Node 22.7 o successivo.

- Ramo `claude/caserta-realismo`: nuova Caserta a quota cane. Misure, schermate e limiti in `docs/caserta/README.md`.

## Moduli di Caserta (`shared/caserta/`)

- `kit.js` utilità, `createPool` (istanze disegnate in un cerchio spostato in avanti, dove guarda la camera: i dettagli compaiono già nella foschia) e `layers` (quote diverse per i lastricati che si sovrappongono), `facades.js` facciate e volumi, `botteghe.js` le tre botteghe inventate con le insegne di `assets/insegne/`, `insegne.js` le insegne dei posti reali, sopra la vetrina più vicina, `street.js` strisce pedonali, cordoli, auto, lampioni, arredo e targhe, `recinti.js` muri, siepi, recinzioni e prati, `shade.js` ombre a terra in tessere da 48 m, `figures.js` persone, ciclisti, piccioni e ombre di ciò che si muove, `life.js` il loro movimento, `luoghi.js` stazione, santuario, edicola e taxi.
- `buildCity(scene, CITY, { cyclists, pigeons, seed })`: la Corsa passa `false` per i primi due, perché lì bici e piccioni sono ostacoli. `city.updateTrees(secondi, camera, { x, y })` aggiorna tutto; il terzo argomento è la posizione di Joker, facoltativo.
- Funzioni aggiunte a `buildCity`: `move(x, y, mx, my)` fa il passo di Joker e restituisce `[x, y, fermo]` (scivola lungo i muri, gira attorno a paletti e panchine), `near(x, y, m)` oggetti tondi vicini, `nearWall(x, y, m)` muri e siepi vicini, `surface(x, y)` quota della superficie disegnata, per appoggiarci un oggetto (la usano coni e piccioni della Corsa), `agents()` chi è in scena.
- Passanti, ciclisti e piccioni di contorno non hanno collisioni: girano loro attorno a Joker, e le bici passano dal lato che non lo copre alla camera. I passanti aggirano anche lampioni, tronchi e arredo: chi aggiunge un ostacolo sul marciapiede lo registra con `post(x, y, raggio)`, che non ferma Joker, o con `solid`, che lo ferma. Panchine, cestini, fioriere, paletti ed edicola fermano Joker, ma stanno ad almeno 3,4 m dalla pista. Muri, siepi e recinzioni non lo fermano, come prima.
- `CITY.cross` non cambia: `placeCrossings` in `street.js` decide larghezza, posto e, dove la ciclabile taglia un passo carrabile, direzione delle strisce, fuori dagli incroci.
- Le pareti hanno una sola faccia, verso l'esterno. Joker cammina a quota zero: il cordolo è un rilievo di 8 cm e il marciapiede resta piano. Quote delle superfici in metri, da tenere distinte per evitare sfarfallii: prati 0,006, marciapiedi 0,009-0,015, strade 0,016-0,02, sterrati 0,027, sentieri 0,029, percorsi pedonali 0,031-0,036, mezzeria 0,04, strisce 0,045, ciclabile 0,05, tracciato 0,07, ombre 0,074-0,079, cordolo 0,085, anello degli ossi e pozzanghere 0,09. Marciapiedi e percorsi pedonali prendono la quota da `layers`, a passi di 1 mm.
- Ogni combinazione nuova di opzioni di un materiale è uno shader in più da compilare all'avvio (ora circa 20, `main` ne aveva 15): riusa `paint()` e i materiali che ci sono.
- `docs/caserta/pilota.js` prova i giochi e la vita di strada senza disegnare. I passanti seguono l'orologio della pagina, quindi per le statistiche usa `vita({ seme })`, che ha il suo, e prova più semi: uno solo inganna.
- Se cambi un modulo aumenta `?v=` negli import dei moduli e nelle quattro pagine.

## Avvio in locale
`npm start` (oppure `node serve.js [cartella] [porta]`) e apri http://localhost:8000. Python non è installato su questo PC: usare Node.

## Convenzioni del codice
- Moduli ES senza build. Ogni gioco è una cartella con `index.html`; importa da `../../shared/` e usa `shared/ui.css`.
- Codice comune in `shared/`: `createStage(canvas, { fog, far })` (renderer, luci, `follow(x, z)` per l'ombra), `createControls(canvas, stick, knob)` (`inp`, `read()`), `createWalker(camera, { dist, height, look })` (`steer`, `follow`, `face`, `heading`, `camYaw`, `speed`, `turn`), `buildCity(scene, CITY)` in `city3d.js` (`blocked`, `streetAt`, `placeAt`, `drawMap(ctx, x, y, heading, marks)`, `updateTrees(seconds, camera)`, `box`).
- `shared/medals.js`: soglie delle medaglie (`LIMITS`), chiavi dei record (`KEYS`), `medals(gioco)`, `medalFor`, `getBest`/`setBest`. Home e giochi le leggono da lì.
- Schede di inizio e fine: pulsante `.go` più link `.menu` alla home, dentro `.acts` (stili in `shared/ui.css`).
- Usa `await createJoker()` da `shared/dog.js`. Carica `assets/joker.glb` e usa `shared/joker.js` come alternativa in caso di errore. Restano disponibili `joker.group`, `joker.head` e `joker.update(dt, stato)`. Per le nuove andature puoi passare `phase` e `galloping`, per lo sguardo `interest`.
- Comandi: joystick che compare dove si tocca, frecce/WASD; movimento relativo alla camera; camera che ruota dietro a Joker.
- Città: x = est, y = nord in metri, origine lat 41.075 lon 14.345; nel mondo 3D Z = -y. `shared/city.js` ha `roads`, `bld`, `route`, `trees`, `walls`, `green`, `cross`, `places`, `box`.
- Ogni gioco espone `window.__g` (step, inp, st) per provarlo con un pilota automatico senza disegnare ogni fotogramma.

## Da sapere
- Lo script che ha prodotto `city.js` dai file in `data/` non è nel repo: va riscritto se serve rigenerare la città (ritaglio a x[-1560,1100] y[-1150,900], percorso per punti di passaggio sulle vie della pista 3).
- `CITY.route` ha tre vicoli ciechi di pochi metri (va e torna): la Corsa li toglie prima di usarlo; chi segue il percorso col pilota deve fare lo stesso.
- La Corsa usa solo i primi 1575 m della pista (piazza Garibaldi → piazza Andolfato), Joker a 8 m/s, limite 5:00: ogni gioco deve durare al massimo 5 minuti.
- Raccolta: 12 ossi nei primi 1300 m della pista, Joker a 7 m/s, limite 5:00; il pilota automatico li prende tutti in 170-177 s.
- Medaglie della Corsa tarate col pilota automatico (segue la pista con 7 m di anticipo e schiva): 194-208 s schivando, 223-231 s senza. Se cambiano percorso, velocità o ostacoli, ritararle.
- Caccia agli odori: griglia di 2 m attorno alla partenza (440 m di lato) con le celle libere e la distanza a piedi dall'odore; serve al naso, alla freccia di Annusa e al pilota. Una cella è libera solo se lo sono anche i 4 punti a 1 m dal centro, se no Joker resta incastrato negli spigoli. La freccia indica una cella solo se ci si arriva in linea retta.
- Il tracciato è 3,7 km ricostruiti dai nomi delle vie, contro i 4,9 dichiarati.
- Confronta le prestazioni con la stessa scena e la stessa qualità grafica. Distingui i test in emulazione dalle prove su Android fisico.
- Attribuzione obbligatoria: © OpenStreetMap contributors.

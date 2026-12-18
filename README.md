# Giochi di Joker

Giochi 3D da browser con Joker, il cane di Vincenzo, ambientati a Caserta e al Lago delle Ginestre. Three.js, nessuna installazione: si gioca da un link, su telefono e PC.

[Apri i giochi](https://vmennillo-cmd.github.io/jokergame/) · [Passeggia al lago](https://vmennillo-cmd.github.io/jokergame/games/passeggiata/) · [Joker in 3D](https://vmennillo-cmd.github.io/jokergame/joker.html)

## Avvio in locale

Serve Node.js (nessuna dipendenza da installare):

```bash
npm start
```

oppure `node serve.js`. Poi apri http://localhost:8000 . Serve un server perché i giochi caricano moduli JavaScript. Per un'altra porta: `node serve.js . 8080`.

## Struttura

- `index.html` — menu dei cinque giochi, audio e impostazioni. I collegamenti agli strumenti di sviluppo sono esclusi dal menu.
- `shared/` — codice comune a tutti i giochi:
  - `joker.js` — il modello di Joker costruito a codice, con animazioni. `three.module.min.js` — three.js r170.
  - `stage.js` (renderer, luci, camera), `controls.js` (joystick e tastiera), `walker.js` (andatura di Joker e camera che lo segue), `ui.css` (stile comune), `medals.js` (medaglie e record).
  - `city.js` — la città già elaborata dai dati OpenStreetMap; `city3d.js` la costruisce in 3D e disegna la mappa.
  - `caserta/` — facciate, botteghe, arredo, muri e siepi, ombre, passanti e luoghi della città. Cosa è verificato e cosa è indicativo: `docs/caserta/README.md`.
- `games/riporto/` — gioco 1: riporto nel prato.
- `games/passeggiata/` — gioco 2: passeggiata libera al lago. Il percorso a Caserta è disponibile in `games/passeggiata/caserta.html`.
- `games/raccolta/` — gioco 3: raccogliere 12 ossi nei primi 1,3 km della pista ciclabile, massimo 5 minuti, con record.
- `games/corsa/` — gioco 4: corsa a tempo (massimo 5 minuti) da piazza Garibaldi a piazza Andolfato, con porte da non saltare, ostacoli e medaglie.
- `games/odori/` — gioco 5: caccia a 5 odori nascosti nel quartiere della stazione, col naso caldo/freddo e il fiuto.
- `modello/` — anteprima di Joker con confronto foto e cursori del muso.
- `data/` — dati grezzi OpenStreetMap da cui è stata ricavata `shared/city.js`.
- `serve.js` — server statico per l'avvio in locale (`npm start`).

## Menu e impostazioni

L’ingranaggio sulla home e il pulsante Impostazioni in pausa aprono lo stesso pannello. Audio, volume, suoni della natura, grafica, sensibilità, inquadratura delle soste e suggerimenti al lago si salvano nel browser. Su dispositivo lento prova la grafica Fluida. La sensibilità regola la corsa del joystick e la rotazione al lago.

In Corsa usa Salta o la barra spaziatrice per superare i coni da 22 cm e le pozzanghere. Puoi tenere il joystick premuto. Evita bici e piccioni. Le medaglie e i record di ogni gioco restano sul dispositivo.

## Visuale e musica

Nei minigiochi e nella passeggiata urbana muoviti a sinistra e trascina a destra per guardarti intorno. Pizzica a destra per lo zoom e fai doppio tocco per tornare dietro Joker. Su PC usa il mouse, la rotella e C. Con il controller usa la levetta destra e premi la sinistra per ricentrare la vista. Al lago resta disponibile il pulsante bussola.

La musica originale si ripete durante il gioco e si ferma in pausa. Puoi disattivarla in Impostazioni senza togliere la voce di Joker.

## Controller Bluetooth o USB

Collega il controller al dispositivo e apri il gioco su HTTPS o localhost. Premi e rilascia un tasto per farlo riconoscere dal browser. Serve un controller esposto dalla Gamepad API con mappatura standard. Per sbloccare l'audio alcuni browser richiedono anche un tocco sullo schermo.

- Frecce per navigare, A / ✕ per confermare, B / ○ per tornare indietro nelle finestre. Usa sinistra e destra per cambiare i valori nelle impostazioni. Start / Options mette in pausa o riprende.
- Levetta sinistra per muoverti. In Corsa, Riporto e Caccia agli odori, A / ✕ attiva rispettivamente salto, scatto e fiuto. In Raccolta basta passare sugli ossi. Nella passeggiata urbana A / ✕ riporta sulla pista.
- Al lago la levetta destra sposta la visuale. RT / R2 per correre, LT / L2 oppure A / ✕ per fiutare, B / ○ per abbaiare, X / □ per saltare e Y / △ per Luna. Freccia sinistra per Pipì, destra per Cacca. Select / View apre la mappa. Premi la levetta sinistra per centrare la vista e la destra per nascondere o mostrare i comandi.
- Zona morta radiale del 15%. Scollegando il controller attivo durante una partita il gioco si mette in pausa.

## Passeggiata al Lago delle Ginestre

Un paesaggio originale ispirato agli Appennini. Il percorso storico resta raggiungibile da Vai a Caserta. La versione per il browser richiede WebGL 2. Le texture fotografiche e il cielo sono risorse CC0 di Poly Haven. Gli autori e le fonti sono elencati in games/passeggiata/maps/CREDITS.txt.

- Tocca **Gioca con Luna** o premi **L** e fermati per scambiare un inchino. Prova Salta e Abbaia quando Luna è accanto a Joker. Luna lascia le sue impronte, segue Joker sulla terraferma e lo aspetta a riva. Con **Saluta Luna** o **L** puoi riprendere la passeggiata da solo.
- Cambia la luce in Impostazioni → Luce al lago. Mattino, Giorno e Tramonto regolano il cielo, la foschia, le ombre e il riflesso sull’acqua. Il tramonto è la scelta iniziale.
- Cammina fino in fondo al pontile e fermati vicino ai germani. Joker segue con il muso gli animali che ha davanti. Se abbaia vicino alla famiglia, gli adulti e i piccoli si allontanano. Le scie seguono la direzione del nuoto.
- Lungo la riva, fuori dal pontile, Joker può bagnarsi le zampe fino a circa 6,5 cm di profondità. I passi muovono l’acqua. Sul sentiero e sulla sponda morbida le orme svaniscono gradualmente.
- La distanza percorsa scandisce il passo e la corsa. Gli appoggi sul prato, sullo sterrato, sulla sponda e sulle assi producono suoni sintetici distinti. Dopo la corsa il respiro torna gradualmente tranquillo.
- Cammina con WASD o le frecce. Trascina per ruotare la visuale, usa la rotella per lo zoom, Q ed E per ruotare, C per tornare dietro Joker e Maiusc per correre. Il pulsante Corri mantiene l’andatura fino a un secondo tocco.
- Sul telefono trascina a sinistra dello schermo per muoverti. A destra ruota la vista. Allarga o avvicina due dita sul lato destro per lo zoom.
- Il pulsante della mappa o il tasto M permettono di spostarti fra cinque luoghi. Il contatore somma i metri percorsi da Joker ed esclude gli spostamenti tramite mappa.
- Spazio per saltare e B per abbaiare. Le due animazioni sono realizzate a mano in Blender. I due abbai provengono dalla registrazione di Joker, isolati e filtrati in assets/audio/joker.wav.
- F fa annusare il terreno. Premi 1 per Pipì o 2 per Cacca. I due pulsanti sono disponibili con Joker 4 e Classico. La camera mostra il profilo e torna da sola, salvo rotazione manuale o preferenza di movimento ridotto. La posa dura 3,8 o 4,8 secondi. Il cane riparte con i comandi di movimento. Il getto segue una parabola. Le tracce sul terreno svaniscono dopo 36 secondi o cambiando destinazione.
- H nasconde i comandi per una foto. Tocca lo schermo o premi di nuovo H per ripristinarli. L’altoparlante attiva il paesaggio sonoro sintetizzato nel browser.
- In Joker in 3D puoi rivedere le due animazioni in ciclo, ruotare il cane e mettere in pausa. Apri joker.html#pipi o joker.html#cacca. Il confronto storico Prima mantiene le sue animazioni originali.

## Riporto nel parco

Il parco è una scena originale ispirata ai giardini di Caserta. La facciata, gli alberi e la disposizione del prato sono stilizzati. Le mappe di Caserta usano i dati di OpenStreetMap.

- Il gioco carica automaticamente Joker 4. In caso di errore di caricamento usa il cane procedurale.
- Usa frecce o WASD. Su uno schermo tattile, tieni il dito sul prato e trascinalo nella direzione di marcia.
- In Riporto segui il cerchio per anticipare il primo rimbalzo. Per scattare mentre corri usa lo spazio o il fulmine. Lo scatto dura 1,15 secondi e si può usare ogni 4 secondi.
- Consegna la pallina alla coperta entro 90 secondi. Ogni consegna vale un punto, oppure due se Joker l’ha presa prima del secondo rimbalzo. Il record tiene conto dei punti. I record precedenti rimangono nel browser.
- In tutti i giochi, premi P, Esc o il tasto di pausa per fermarti. Puoi riprendere, ricominciare o tornare al menu. Cambiando scheda la partita va in pausa. Se ricarichi la pagina perdi il turno in corso.
- La logica della pausa è in shared/session.js. La scena 3D del parco è in shared/park.js. Il menu usa shared/home.js e shared/home.css. Il codice di Riporto è in games/riporto/riporto.js.

## Modelli e animazioni

- `joker.html` mostra il modello 3D e le undici animazioni di Joker 4. Trascina il cane per ruotarlo.
- `oggetti.html` raccoglie gli oggetti dei giochi. I modelli GLB sono in `assets/`.
- `shared/dog.js` carica il cane animato e gestisce il modello classico. `shared/props.js` carica gli oggetti.

Fredoka e Nunito sono distribuiti con licenza SIL Open Font License 1.1. Vedi i file in assets/fonts/.

Three.js r170 e moduli aggiuntivi © Three.js Authors, licenza MIT in [shared/THREE-LICENSE.txt](shared/THREE-LICENSE.txt).

## Stato e prossimi passi

Vedi `CLAUDE.md` e il documento "Giochi di Joker — stato del progetto".

Dati cartografici © OpenStreetMap contributors (ODbL).

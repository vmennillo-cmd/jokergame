# Realismo di Caserta · issue #1

Stessi punti, stessa inquadratura: a sinistra `main` (`052ee4e`), a destra questo ramo.

| Prima | Dopo |
|---|---|
| ![Piazza Garibaldi prima](prima-garibaldi.jpg) | ![Piazza Garibaldi dopo](dopo-garibaldi.jpg) |
| ![Via Verdi prima](prima-verdi.jpg) | ![Via Verdi dopo](dopo-verdi.jpg) |
| ![Muro del Macrico prima](prima-muro.jpg) | ![Muro del Macrico dopo](dopo-muro.jpg) |
| ![Parco prima](prima-parco.jpg) | ![Parco dopo](dopo-parco.jpg) |
| ![Telefono emulato prima](prima-mobile.jpg) | ![Telefono emulato dopo](dopo-mobile.jpg) |

| Stazione | Bottega inventata | Ciclista | Piccioni |
|---|---|---|---|
| ![Stazione](dopo-stazione.jpg) | ![Bottega](dopo-bottega.jpg) | ![Ciclista](dopo-bici.jpg) | ![Piccioni](dopo-piccioni.jpg) |

## Verificato e indicativo

- **Da OpenStreetMap**: pianta degli edifici, strade, ciclabili, muri, siepi e prati, nomi sulle targhe e sulle insegne, posizione di stazione, Santuario di Sant'Anna, edicola di viale Vittorio Veneto e posteggio taxi.
- **Da OpenStreetMap, con adattamenti**: le strisce pedonali. Dei 131 punti della mappa ne sono disegnati 128, perché tre erano doppioni, e 47 sono spostati lungo la loro via, fino a 6 m, per non finire dentro l'incrocio. Dieci sono girati: dove la ciclabile taglia un passo carrabile la mappa dà la direzione della strada accanto. I muri si aprono dove li attraversa una strada o la pista.
- **Indicativo**: colori, aperture, balconi, vetrine, altezze dove la mappa non le riporta, materiali e altezze di muri e siepi, facciate della stazione e del santuario, forma dell'edicola, arredo, auto, cordoli e lastricati. Nessun confronto con fotografie dei luoghi.
- **Inventato**: le tre botteghe con le insegne di `assets/insegne/` (Barbone e 'A Pizza è Mia in via Verdi, Dente Canino in via Renella). Non sostituiscono esercizi reali e il loro nome non compare fra i luoghi della mappa.

## Cosa cambia nei giochi

Regole, limiti, medaglie e record sono quelli di prima. Muri, siepi e recinzioni non fermano Joker, come su `main`. Sono corretti questi difetti, che c'erano già:

- Odori: la freccia di Annusa tagliava gli spigoli e Joker restava contro i muri.
- Raccolta: l'anello degli ossi spariva a metà sotto la pista, e su 12.000 ossi 166 finivano a ridosso di un muro e 297 oltre il muro. Ora nessuno.
- Le insegne dei posti reali erano scritte a specchio.
- I prati non si vedevano, perché le facce guardavano verso il basso.
- "Torna alla pista" non rispondeva al secondo dito mentre il pollice teneva il joystick.

## Prestazioni

Passeggiata a Caserta sullo stesso PC (GPU Intel Arc integrata), `misura.js` alternato quattro volte fra `main` e ramo. Ogni casella è `main` → ramo; le chiamate di disegno comprendono le ombre, i millisecondi sono la mediana.

**Telefono emulato, 375×812, densità 2**

| Punto | Triangoli | Chiamate | Millisecondi |
|---|---|---|---|
| Piazza Garibaldi | 659 mila → 393 mila | 66 → 89 | 5,9 → 4,9 |
| Via Verdi | 618 mila → 375 mila | 66 → 100 | 4,8 → 4,8 |
| Piazza Sant’Anna | 600 mila → 318 mila | 66 → 97 | 5,7 → 4,6 |
| Muro del Macrico | 598 mila → 316 mila | 58 → 92 | 3,8 → 4,0 |
| Parco | 683 mila → 382 mila | 66 → 88 | 4,0 → 4,2 |

**Desktop, 1280×800**

| Punto | Triangoli | Chiamate | Millisecondi |
|---|---|---|---|
| Piazza Garibaldi | 765 mila → 541 mila | 66 → 102 | 5,8 → 5,2 |
| Via Verdi | 744 mila → 607 mila | 66 → 107 | 5,3 → 4,9 |
| Piazza Sant’Anna | 688 mila → 422 mila | 66 → 102 | 4,9 → 4,7 |
| Muro del Macrico | 611 mila → 354 mila | 62 → 101 | 3,5 → 4,2 |
| Parco | 768 mila → 527 mila | 66 → 108 | 4,0 → 4,4 |

Il costo per fotogramma è quasi alla pari: meno triangoli, più chiamate. Il ramo è più leggero in piazza Garibaldi e più pesante al muro del Macrico in formato desktop (0,7 ms in più).

Correndo per 400 m a 7 m/s (6.800 fotogrammi per prova), nessun fotogramma supera i 33 ms. Sopra i 16,7 ms ce n'è uno solo, sul ramo in formato desktop (23 ms).

L'avvio è più lungo, perché la città si costruisce all'apertura. Mediana di cinque aperture: pagina pronta in 0,61 s su `main` e 1,05 s sul ramo con il telefono emulato, 0,65 s e 1,21 s in formato desktop. Gli shader da compilare passano da 15 a 20.

Il telefono è emulato da Edge sullo stesso PC: i numeri servono per il confronto, non dicono quanti fotogrammi farà un telefono vero.

## Prove di gioco (pilota automatico)

| Gioco | Partite | Riuscite | Tempo minimo / mediano / massimo |
|---|---|---|---|
| Corsa, schivando | 150 | 150 con 5 porte | 194,0 / 194,3 / 202,5 s |
| Corsa, senza schivare | 8 | 8 con 5 porte | 219,7 / 234,8 / 236,3 s |
| Raccolta | 150 | 150 con 12 ossi | 168,9 / 173,7 / 178,3 s |
| Odori | 600 | 600 con 5 odori | 55,4 / 77,5 / 94,7 s |
| Odori, regole del telefono | 400 | 400 con 5 odori | 55,3 / 77,4 / 95,4 s |

Nessuna partita bloccata. Con gli stessi semi `main` finiva 574 partite di Odori su 600, con Joker fermo contro un muro in 26. Le soglie delle medaglie restano giuste e non sono cambiate.

Nella Corsa, 6 coni colpiti su 6 senza saltare e 0 su 6 saltando; lo stesso con le pozzanghere.

## Passanti, bici e piccioni

Dodici semi, 1.132 minuti simulati a 2,2, 5 e 7 m/s:

- Nessuno compare o sparisce in vista. Una volta un ciclista fa uno scarto di 18 cm, per quattro fotogrammi.
- Un contatto fra un ciclista e un ostacolo, a 85 m da Joker. Un passaggio a meno di 60 cm da Joker.
- A passo d'uomo, in media: 7,6 passanti in vista, un ciclista entro 45 m per il 52% del tempo, piccioni entro 30 m per il 76%. Sul telefono 3,9, 35% e 49%, perché se ne disegnano meno.
- Con Joker fermo nessuno lo copre alla camera, in 240 minuti. Camminando per 107 minuti un ciclista lo copre 11 volte in formato desktop (al massimo 0,99 s) e 3 sul telefono (al massimo 0,54 s). I pedoni mai.

## Touch

Edge senza finestra con un telefono emulato a 375×812 e tocchi a più dita mandati dal protocollo di debug. Nelle quattro modalità: joystick, secondo e terzo dito, pausa e ripresa, tocco annullato dal sistema. Il secondo dito fa partire Salta, Annusa e Torna alla pista senza fermare Joker.

Con il pollice sul joystick il secondo dito **non** apre la Pausa, neanche su `main`: `shared/session.js` aspetta l'evento `click`. È un modulo comune e non l'ho toccato; `bindTouch` di `shared/controls.js` risolve.

## Limiti

- Nessuna prova su un telefono Android fisico né con un controller fisico.
- L'aspetto delle vie è indicativo e va confrontato con fotografie dei luoghi.
- L'avvio è più lungo, come detto sopra.
- Dove la mappa non ha edifici restano spiazzi vuoti lastricati.

## Come ripetere le prove

- `misura.js`: incollalo nella console della Passeggiata a Caserta dopo Inizia.
- `pilota.js`: dalla console di un gioco aperto in locale, `(await import('/docs/caserta/pilota.js')).corsa(10)`. Allo stesso modo `raccolta(10)`, `odori(10)` e, nella Passeggiata, `vita({ seme: 5, velocita: 5 })`. A parità di semi le partite si ripetono. Per `vita` usa più semi: uno solo inganna.

# Realismo di Caserta · issue #1

| Prima | Dopo |
|---|---|
| ![Piazza Garibaldi prima](prima-garibaldi.jpg) | ![Piazza Garibaldi dopo](dopo-garibaldi.jpg) |
| ![Via Verdi prima](prima-verdi.jpg) | ![Via Verdi dopo](dopo-verdi.jpg) |
| ![Mobile prima](prima-mobile.jpg) | ![Mobile dopo](dopo-mobile.jpg) |

Stazione: ![Stazione](dopo-stazione.jpg) Ciclista: ![Ciclista](dopo-bici.jpg)

## Verificato e indicativo

- **Da OpenStreetMap**: pianta degli edifici, strade, attraversamenti, ciclabili, nomi sulle targhe e sulle insegne, posizione di stazione, Santuario di Sant'Anna, edicola di viale Vittorio Veneto e posteggio taxi.
- **Indicativo**: colori, aperture, balconi, vetrine, altezze dove la mappa non le riporta, facciate della stazione e del santuario, forma dell'edicola, arredo, auto, cordoli e lastricati. Nessun confronto con fotografie dei luoghi.

## Prestazioni

Passeggiata a Caserta, stessa inquadratura, stesso PC. Millisecondi per fotogramma, mediana di 90, con `misura.js`.

| Punto | Triangoli prima → dopo | ms prima → dopo |
|---|---|---|
| Desktop, piazza Garibaldi | 765 → 517 mila | 9,4 → 8,2 |
| Desktop, via Verdi | 744 → 585 mila | 7,2 → 6,8 |
| Desktop, piazza Sant'Anna | 688 → 432 mila | 7,7 → 8,3 |
| Mobile emulato, piazza Garibaldi | 659 → 382 mila | 7,7 → 8,8 |
| Mobile emulato, via Verdi | 618 → 383 mila | 7,4 → 5,9 |
| Mobile emulato, piazza Sant'Anna | 600 → 321 mila | 7,7 → 6,5 |

Draw call su mobile emulato: da 66 a 71-77. Pagina pronta: da 1,7 a 2,0 s. I tempi mobili usano la GPU del PC: servono solo per il confronto, non dicono quanti fotogrammi farà un telefono.

## Prove di gioco (pilota automatico)

- Corsa: 5 porte su 5, 194-203 s schivando e 216-235 s senza. Due partite su 19 fra quelle che schivavano si sono bloccate dopo la terza porta. Per una ho il punto: lo spigolo di un edificio a (-327, -662), dove le collisioni sono identiche a `main`; per l'altra il punto non è stato registrato.
- Raccolta: 12 ossi su 12 in 171-176 s. Odori: 5 su 5 in 63-81 s.
- Corsa con eventi touch simulati: joystick, salto col secondo dito, pausa e ripresa.
- Da fare: prova su Android fisico.

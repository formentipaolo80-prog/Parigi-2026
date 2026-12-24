# Parigi 2026 · Avventura in famiglia

Itinerario 26-30 dicembre, trasporti, senza glutine, biglietti privati importabili sul dispositivo e caccia al tesoro cooperativa in 19 tappe.

## Pubblicazione

Caricare tutti i file della cartella sul repository GitHub Pages (root), sostituendo index.html, Caccia_al_tesoro_stampabile.pdf e sw.js.

**Non caricare mai sul repository pubblico i PDF dei biglietti nominativi, né le fotografie dei loro QR.** Sono importabili solo dal telefono nella sezione Biglietti dell'app.

## Caccia al tesoro

Un solo percorso per entrambi: enigmi in sequenza che rivelano il luogo successivo, cinque sigilli dei giorni e premio all'ultima tappa. Le soluzioni degli adulti sono in un PDF separato, che non viene pubblicato.

## Mappe offline (19/12/2026)
Aprire Mappe offline su Wi-Fi e scaricare le nove zone una alla volta. I dati vettoriali delle strade OpenStreetMap (ODbL, non tiles) vengono salvati in IndexedDB e utilizzati sul dispositivo da un algoritmo A*. La mappa dei luoghi e la guida dei trasporti sono già incluse anche senza il download stradale. Il percorso calcolato è orientativo: nessun traffico, modifiche del servizio o chiusure in tempo reale. Le coordinate dei segnaposto sono orientative; geocodifica civici via API IGN come passaggio opzionale. Conservare il PDF metro RATP e un navigatore offline dedicato come riserva. Provare in modalità aereo prima della partenza.
Il service worker precachea i file della guida e mantiene la mappa in un database separato.

## Aggiornamento itinerario 24/12/2026
27: Sainte-Chapelle, Conciergerie, Notre-Dame, mercatino, Panthéon e Marais. 28: Palais Royal, Galerie Vivienne, Louvre, Orangerie, shopping e Arco. 29: Grévin, Trocadéro, crociera e Torre Eiffel. Percorsi offline pre-caricati e link Google Maps aggiornati; gli ingressi nuovi non sono ancora acquistati.

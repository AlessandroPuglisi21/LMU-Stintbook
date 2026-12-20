# LMU Stintbook

App desktop per Windows che legge i file dei risultati di **Le Mans Ultimate** e mostra i tuoi tempi, i record personali, i settori, il passo gara e i progressi nel tempo.

Funziona completamente offline: nessun server, nessuna porta aperta. Legge la cartella dei risultati **in sola lettura**.

## Come si usa

Doppio clic sul collegamento **LMU Stintbook** sul Desktop.

Al primo avvio l'app trova da sola la cartella dei risultati di LMU tramite Steam (registro di Windows e librerie di Steam), per esempio:

```
C:\Program Files (x86)\Steam\steamapps\common\Le Mans Ultimate\UserData\Log\Results
```

Se non la trova, una schermata spiega come recuperarla da Steam (Libreria → clic destro su Le Mans Ultimate → Gestisci → Sfoglia i file locali → UserData\Log\Results) e permette di sceglierla. Il percorso si cambia anche in **Impostazioni** (pulsante "Scegli cartella").
Il pilota viene riconosciuto in automatico: è il nome che compare come giocatore nel maggior numero di sessioni. Quando LMU salva una nuova sessione, l'app si aggiorna da sola e mostra l'avviso "Nuova sessione caricata".

## Pagine

In alto ci sono cinque voci: **Panoramica**, **Sessioni**, **Garage**, **Piste** e **Piloti**. Le impostazioni si aprono con l'icona a destra.

**Cerca tutto con Ctrl+K** (o col campo "Cerca" in alto): piste, auto, piloti, sessioni e azioni, scegliendo con le frecce e Invio.

**Stai guardando**: sotto la barra in alto scegli Classe → Auto → Pista. La scelta vale in tutte le pagine (panoramica, sessioni, garage, piste, piloti) e resta salvata alla riapertura. "Azzera" la toglie.

| Pagina | Cosa mostra |
|---|---|
| **Panoramica** | L'ultima sessione in grande con la mappa della pista, i numeri degli ultimi 30 giorni confrontati con i 30 precedenti, le sessioni recenti con la legenda dei colori delle classi, le tue auto e le piste più guidate |
| **Sessioni** | Tutte le sessioni con mappa, posizione in classe, tipo e periodo; ordinamento per colonna; divise in pagine grandi quanto la finestra |
| **Dettaglio sessione** | Puoi dare un **titolo** alla sessione o **nasconderla** (non conta più nei record e nelle statistiche; il file resta nella cartella e si ripristina quando vuoi). Giro migliore e settori, giro ideale, passo, costanza, risultato e mappa; schede **Riepilogo** (condizioni, limiti della pista, grafico a scelta), **Classifica** (tutti i piloti: clic su uno per confrontarti) e **Giri** |
| **Garage** | Le auto guidate, raggruppate per classe, con numero di gara, sessioni, km, ore e piste. Ogni auto ha la sua pagina con il record su ogni pista e le sessioni recenti |
| **Piste** | Le piste con la mappa del tracciato e il record, poi tutte le altre piste di LMU con il DLC che le contiene e il lucchetto su quelle dei DLC che non hai (letti dalla configurazione locale di Steam, in sola lettura). Nella pagina di una pista scegli l'auto e trovi il record con i settori, e le schede **Andamento** (giro migliore nel tempo, dove migliorare, passo e costanza), **Le tue sessioni** e **Tra i piloti incontrati** |
| **Piloti** | I piloti incontrati online, ognuno col suo casco colorato: in quante gare hai chiuso davanti, chi va più forte sul giro, distacco tipico. Nella pagina di un pilota prima **i suoi tempi** della sessione scelta (giro migliore, passo, tabella dei giri), poi il **confronto con te**: testa a testa, tutti i giri (media per settore, grafici, distacco in pista in gara, tabella giro per giro) oppure un giro alla volta, scegliendo i due giri da confrontare settore per settore |
| **Impostazioni** | Cartella dei risultati, pilota riconosciuto, sessioni nascoste (da ripristinare), file ignorati |

Le mappe dei tracciati vengono da OpenStreetMap (© OpenStreetMap contributors) e sono incluse nell'app: le varianti di alcune piste sono indicative.

### Colori dei tempi

- **Viola**: record personale di sempre per quella pista con quell'auto
- **Verde**: migliore della sessione
- **Giallo**: più lento del giro precedente
- **Grigio**: giro non pulito (giro 1, box, oltre il 107%, senza tempo)

## Sviluppo

Requisiti: Node.js 20.19+ (testato con Node 24) e npm.

```bash
npm install            # dipendenze (tutte locali al progetto)
npm run dev            # app in modalità sviluppo con ricarica automatica
npm run check-parser   # verifica del parser su tutti i file reali
npm run typecheck      # controllo dei tipi TypeScript
npm run release        # typecheck + build + eseguibile + collegamento sul Desktop
```

Dopo una modifica al codice basta `npm run release`: ricompila `release/win-unpacked/LMU Stintbook.exe` e aggiorna il collegamento sul Desktop.

## Installer e aggiornamenti

`npm run dist:installer` crea in `release/installer/` l'installer `LMU-Stintbook-Setup.exe` (si installa per l'utente, senza permessi di amministratore) con `latest.yml` e `.blockmap`.
L'app installata si aggiorna da sola dalle release di GitHub: controlla all'avvio e ogni 6 ore, scarica in background e installa alla chiusura. Si spegne in Impostazioni → Aggiornamenti. È l'unica funzione che va in rete e contatta solo GitHub.

Per pubblicare una versione: alza `version` in `package.json`, crea il tag (`git tag v1.1.0`) e fai push del tag. La GitHub Action `release.yml` compila e carica una release in bozza; quando la pubblichi dalla pagina Releases, gli utenti ricevono l'aggiornamento. Il repository è indicato in `publish` in `electron-builder.yml`.

Altri comandi: `npm run build` (solo build in `out/`), `npm run tracks` (riscarica le mappe da OpenStreetMap: unico comando che va in rete), `npm run dist` (build + eseguibile), `npm run shortcut` (solo collegamento), `npm run icons` (rigenera `build/icon.png` e `build/icon.ico` da `build/logo.png`).

Impostazioni e log dell'app: `%APPDATA%\LMU Stintbook\` (`settings.json`, `logs\main.log`).

## Stack

Electron + electron-vite, React 19 + TypeScript, Tailwind CSS 4, Recharts, motion, lucide-react, react-router (HashRouter), zustand, electron-builder. Font Inter e Saira inclusi nel progetto (@fontsource).

I dettagli tecnici (architettura, API del preload, definizioni dei calcoli) sono in [CLAUDE.md](CLAUDE.md).

## Licenza

Codice con licenza [MIT](LICENSE). Contorni delle piste © OpenStreetMap contributors, con licenza ODbL.

Progetto indipendente: non è affiliato a Motorsport Games, Studio 397 o all'ACO. Le Mans Ultimate è un marchio dei rispettivi proprietari.

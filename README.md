# LMU Lap Tracker

App desktop per Windows che legge i file dei risultati di **Le Mans Ultimate** e mostra i tuoi tempi, i record personali, i settori, il passo gara e i progressi nel tempo.

Funziona completamente offline: nessun server, nessuna porta aperta. Legge la cartella dei risultati **in sola lettura**.

## Come si usa

Doppio clic sul collegamento **LMU Lap Tracker** sul Desktop.

All'avvio l'app legge tutti i file della cartella:

```
D:\SteamLibrary\steamapps\common\Le Mans Ultimate\UserData\Log\Results
```

Il percorso si cambia in **Impostazioni** (pulsante "Scegli cartella"). Quando LMU salva una nuova sessione, l'app si aggiorna da sola e mostra l'avviso "Nuova sessione caricata".

## Pagine

| Pagina | Cosa mostra |
|---|---|
| **Dashboard** | Totali (sessioni, giri, km, ore, piste, auto), ultime sessioni, record battuti di recente, piste più guidate |
| **Sessioni** | Tutte le sessioni con filtri (pista, auto, classe, tipo, periodo) e ordinamento per colonna |
| **Dettaglio sessione** | Giri con settori colorati, giro ideale, passo, costanza, limiti della pista, grafici di tempi, settori, gomme, carburante e posizione |
| **Piste** | Elenco delle piste con il record; per ogni pista la classifica personale, i migliori settori di sempre e il miglior passo gara |
| **Progressi** | Per pista + auto: andamento del giro migliore, dei settori, del passo e della costanza, e il riquadro "Dove migliorare" |
| **Impostazioni** | Cartella dei risultati, nome del pilota, file ignorati |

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

Dopo una modifica al codice basta `npm run release`: ricompila `release/win-unpacked/LMU Lap Tracker.exe` e aggiorna il collegamento sul Desktop.

Altri comandi: `npm run build` (solo build in `out/`), `npm run dist` (build + eseguibile), `npm run shortcut` (solo collegamento), `npm run icons` (rigenera `build/icon.png` e `build/icon.ico` da `build/icon.svg`).

Impostazioni e log dell'app: `%APPDATA%\LMU Lap Tracker\` (`settings.json`, `logs\main.log`).

## Stack

Electron + electron-vite, React 19 + TypeScript, Tailwind CSS 4, Recharts, lucide-react, react-router (HashRouter), zustand, electron-builder. Font Inter e JetBrains Mono inclusi nel progetto (@fontsource).

I dettagli tecnici (architettura, API del preload, definizioni dei calcoli) sono in [CLAUDE.md](CLAUDE.md).

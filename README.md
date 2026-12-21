<p align="center">
  <img src="build/logo.png" alt="LMU Stintbook logo" width="200">
</p>

# LMU Stintbook

A Windows desktop app that reads the results files written by **Le Mans Ultimate** and turns them into your lap times, personal bests, sectors, race pace and progress over time.

It works entirely offline: no account, no server, no open ports. The results folder is opened **read-only**, and nothing in it is ever changed.

> The interface is currently available in **Italian only**. More languages may come later.

## Install

1. Download `LMU-Stintbook-Setup.exe` from the [Releases](../../releases) page.
2. Run it. It installs for your Windows user only and needs no administrator rights.

The installer is not code-signed yet, so Windows SmartScreen may show a warning. Choose **More info → Run anyway**.

The installed app keeps itself up to date from the GitHub releases. It checks at startup and every 6 hours, downloads in the background and installs when you close it. You can turn this off in Settings (Impostazioni → Aggiornamenti). Checking for updates is the only time the app goes online, and it only ever contacts GitHub.

## First start

The app finds the Le Mans Ultimate results folder on its own by asking Steam (Windows registry and Steam library folders), for example:

```
C:\Program Files (x86)\Steam\steamapps\common\Le Mans Ultimate\UserData\Log\Results
```

If it cannot find the folder, a screen explains how to locate it in Steam and lets you pick it: Library → right-click Le Mans Ultimate → Manage → Browse local files → `UserData\Log\Results`. You can change the folder later in Settings.

On the very first start a welcome screen shows where the results were found and offers a quick guided tour (six steps, skippable). You can replay the tour from Settings.

Your driver is recognised automatically as the name that appears as the player in the most sessions. When the game saves a new session, the app picks it up by itself.

## What it shows

| Page | Contents |
|---|---|
| **Overview** (Panoramica) | Your latest session with the track map, the last 30 days compared with the 30 before, recent sessions with the class colour legend, your cars and most-driven tracks |
| **Sessions** (Sessioni) | Every session with its track map, class position, type and date. Sortable, split into pages that fit the window |
| **Session detail** | Best lap and sectors, ideal lap, pace, consistency, result, track limits, the full classification and every lap. You can give a session a title or hide it. Hiding only removes it from the app's records and statistics; the file is never touched |
| **Garage** | The cars you have driven, grouped by class, with sessions, distance, hours and tracks. Each car has its own page with its record on every track |
| **Tracks** (Piste) | The tracks you have driven with their record. Then every other LMU track with the DLC that contains it, and a lock on the DLC you don't own (read from Steam's local configuration, read-only). Each track has its progress over time, where to improve, pace and consistency, your sessions and a ranking among the drivers you've met |
| **Drivers** (Piloti) | The human drivers you have met online: who finished ahead, who is faster over a lap, typical gaps. Each driver's page shows their times first, then a detailed comparison with you: head to head, lap by lap, sector by sector, or any two laps side by side |

Search everything with **Ctrl+K**. A filter bar (class → car → track) narrows every page at once and is remembered between launches.

### Lap time colours

- **Purple**: all-time personal best for that track and car
- **Green**: best of the session
- **Yellow**: slower than the previous lap
- **Grey**: not a clean lap (lap 1, in or out of the pits, over 107%, or no time)

## Privacy

- The results files and the settings stay on your computer. Settings and logs are in `%APPDATA%\LMU Stintbook\`.
- Owned DLC is read only as a list of app IDs from Steam's local configuration. No other Steam data is read.
- The only network traffic is the update check against this repository's GitHub releases. It can be switched off.

## Development

Requirements: Node.js 20.19 or later (tested with Node 24) and npm. Everything is installed locally in the project.

```bash
npm install                 # dependencies
npm run dev                 # development mode with hot reload
npm run typecheck           # TypeScript checks
npm run check-parser [dir]  # run the parser and statistics on a folder of real results files
npm run dist                # build + unpacked app in release/win-unpacked/
npm run dist:installer      # NSIS installer in release/installer/ (does not publish)
npm run icons               # regenerate the icons from build/logo.png
npm run tracks              # re-download track outlines from OpenStreetMap (development only)
```

If `node_modules/electron/dist` is missing after `npm install`, run `node node_modules/electron/install.js`.

### Releasing

Bump `version` in `package.json`, then create and push a tag such as `v1.1.0`. The `release.yml` GitHub Action builds the installer on Windows and uploads it as a **draft** release. Users receive the update once the draft is published on GitHub.

### Stack

Electron with electron-vite, React 19 and TypeScript, Tailwind CSS 4, Recharts, motion, lucide-react, react-router, zustand, electron-builder and electron-updater. Inter and Saira fonts are bundled through @fontsource.

The renderer runs with `contextIsolation`, `sandbox` and no Node integration. It talks to the main process only through a small preload API (`window.lmu`), and XML parsing happens in the renderer with `DOMParser`.

## Code signing policy

Windows releases are built from this repository's source code by GitHub Actions ([release.yml](.github/workflows/release.yml)); nothing is built or uploaded by hand.

- Code signing: free code signing for open-source projects by SignPath Foundation has been requested. Until it is granted, releases are not signed.
- Committers and reviewers: [AlessandroPuglisi21](https://github.com/AlessandroPuglisi21)
- Approvers: [AlessandroPuglisi21](https://github.com/AlessandroPuglisi21)

Privacy: this program does not transfer any information to other networked systems, except the update check against this repository's GitHub releases, which can be turned off in Settings.

## License

Code released under the [MIT License](LICENSE). Track outlines © OpenStreetMap contributors, available under the ODbL.

This is an independent project, not affiliated with or endorsed by Motorsport Games, Studio 397 or the ACO. Le Mans Ultimate is a trademark of its respective owners.

# WOC-System

Der Discord-Bot von **World of Community**: Moderation, Teamverwaltung, Coins, Level, Events, Minispiele und eine simulierte Fußball-Liga.
Alle Einstellungen liegen in der Datenbank und lassen sich per `/settings` oder über das [WOC-Dashboard](https://github.com/World-of-Community/WOC-Dashboard) ändern, ohne den Code anzufassen.

> Hier wegen Hack Club? Siehe [hc_README.md](hc_README.md).

## Inhalt

- [Features](#features)
- [Setup](#setup)
- [Deployment](#deployment)
- [Dashboard](#dashboard)
- [Projektstruktur](#projektstruktur)
- [Entwickeln](#entwickeln)
- [Autoren](#autoren)

## Features

| Bereich | Was drin ist |
|---|---|
| **Community** | Level-System mit Rollen, Coins mit Daily und Shop, Season-Pass, Erfolge, Geburtstage, Invite-Tracker, AFK, Reminder, Vorschläge mit Voting |
| **Minispiele** | Emoji-Quiz, Flaggen-Quiz, Counting, Adventskalender, saisonale Events (Ostern, Halloween, Weihnachten, Silvester) |
| **Fußball-Liga** | Simulierte Liga mit 18 Clubs und Kadern, Live-Konferenz, Tabelle, Torjäger und Coin-Tipps über `/fussball` |
| **Leaderboards** | Nachrichten, Voice, Online-Zeit, Coins, Invites, Event-Siege, Spenden, Season-Pass, mit automatisch aktualisierten Embeds und Gewinner-Ankündigungen |
| **Moderation** | Warns, Timeouts, Bans mit Ban-Datenbank, Reports, Clear, Message- und Channel-Logs |
| **Team** | Teamverwaltung, Team-Meetings mit Erinnerungen, Partner-Bewerbungen, Spielersuche, Feedback- und Event-System |
| **Creator** | Twitch-Live-Ankündigungen und Status für mehrere Streamer, Streamer-Rolle, Creator-Codes, YouTube-Abfrage |
| **System** | Datenbank-Settings, Giveaways, wöchentliche Nachrichten, Werbung, Changelog, Statistiken fürs Dashboard |

## Setup

Voraussetzungen: Node.js 20.19 oder neuer, MongoDB, optional Redis (für das Dashboard).

```bash
npm install
cp .env.example .env   # Werte eintragen
npm start              # oder: npm run dev (nodemon)
```

| Variable | Beschreibung |
|---|---|
| `DISCORD_TOKEN` | Bot-Token |
| `DISCORD_CLIENT_ID` | Application-ID |
| `DISCORD_GUILD_ID` | Server-ID (Guild-Commands) |
| `MONGO_URI` | MongoDB-Verbindungsstring |
| `REDIS_URL` | Redis für die Dashboard-Anbindung (optional) |
| `TWITCH_CLIENT_ID` / `TWITCH_CLIENT_SECRET` | Twitch-App für Status und Live-Ankündigungen |
| `YOUTUBE_API_KEY` | YouTube Data API Key (`/youtube`) |
| `NODE_ENV` | `development` / `production` |
| `LOG_LEVEL` | `debug` / `info` / `warn` / `error` |

Alles andere (Rollen, Kanäle, Threads, Tags, Coins, Twitch-User, Fußball-Liga, …) steht in der Datenbank.
Eine leere Datenbank wird beim ersten Start mit den Defaults aus `src/config/settings.schema.js` befüllt.

## Deployment

```bash
npm run update     # = node update.js
```

`update.js` lädt den aktuellen Stand von `main`, führt bei geänderter `package-lock.json` `npm ci` aus und startet `src/index.js`.
Beendet sich der Bot mit Exit-Code 0 (`/restart`), wird erneut aktualisiert und gestartet; nach einem Absturz startet er mit Backoff neu.
`.env`, `backups/` und `node_modules/` werden dabei nie überschrieben.

## Dashboard

Das Web-Dashboard ist ein eigenes Repo ([WOC-Dashboard](https://github.com/World-of-Community/WOC-Dashboard)) und läuft als eigener Prozess.
Bot und Dashboard nutzen dieselbe MongoDB und reden über Redis (`REDIS_URL`):

- Der Bot veröffentlicht alle 30 s einen Snapshot (Status, Rollen, Kanäle, Commands) und sein Settings-Schema.
- Das Dashboard schickt Befehle zurück (Einstellung setzen, Commands neu registrieren, Emoji-Quiz-Vorschläge, Fußball-Teams und Saison). Der Bot prüft jeden Befehl, bevor er ihn ausführt.

Bot-Seite: `src/core/dashboardBridge.js`, Protokoll: `src/config/dashboardProtocol.js` (Kopie im Dashboard-Repo, beide synchron halten).
Ohne `REDIS_URL` läuft der Bot normal weiter, nur ohne Dashboard.

### Fußball-Liga einrichten

1. Im Dashboard unter **Fußball-Liga → Teams** auf „Standard-Liga laden“ klicken.
2. Unter **Einstellungen** Live-Kanal und Tabellen-Kanal der Liga setzen und „Ligen aktiv“ einschalten.
3. In der **Übersicht** „Spielplan erstellen“ klicken.

Weitere Ligen legst du oben auf der Seite mit „+ Liga“ an. Jede Liga hat eigene Teams, Saison, Spieltage und Kanäle; Spieldauer, Torrate und Tipp-Regeln gelten für alle. Die bisherige Einzel-Liga wird beim ersten Start automatisch zur Liga `pro`.

`node scripts/football-sim.js` simuliert offline eine komplette Saison, zum Prüfen der Balance.

## Projektstruktur

```
src/
  index.js                 Start: env → MongoDB → Settings → Loader → Command-Registrierung → Login
  client.js                Discord-Client + Registries (Commands, Buttons, Modals, Select-Menüs, Schedules)
  config/                  env.js, settings.schema.js, dashboardProtocol.js
  core/                    logger, errors, reply, settings, discordLog, shutdown, dashboardBridge
  database/                connection.js, defineModel.js, models/
  loaders/                 laden Commands, Komponenten, Events, Schedules; registerCommands (REST)
  events/<bereich>/        Event-Listener
  schedules/               Crons und Intervalle
  interactions/
    commands/<kategorie>/  Slash-Commands
    buttons/<bereich>/     Buttons
    modals/                Modals
    selectMenus/           Select-Menüs
  systems/                 Fachlogik (leaderboard, seasonPass, football, twitch, emojiQuiz, vorschlag, …)
  utils/

scripts/                   check-load, db-backup, db-cleanup, db-smoke, football-sim
update.js                  Deploy-Loop
```

Import-Aliase (`package.json` → `imports`): `#client`, `#config`, `#config/*`, `#core/*`, `#db/*`, `#models/*`, `#systems/*`, `#utils/*`

```bash
npm run lint     # ESLint
npm run check    # lädt alle Module ohne Login und DB, bricht bei Ladefehlern ab (läuft auch in CI)
```

## Entwickeln

### Regeln

- Jede Datei hat dieselbe Reihenfolge: **Imports → Konstanten → Hilfsfunktionen → `export default`**.
- Logik, die mehrere Dateien brauchen, gehört nach `src/systems/`. Commands, Events und Schedules rufen sie nur auf.
- Keine hardcodierten Discord-IDs: alles über `settings.get()`, neue Werte ins Schema.
- Kein `try/catch` um den ganzen Handler und kein `console.*`: Fehler werfen (`UserError` für Nutzer-Feedback), der Loader fängt sie.
- Kommentare auf Englisch und nur dort, wo der Code etwas nicht selbst zeigt.
- Alte oder auskommentierte Versionen löschen statt aufheben, dafür gibt es Git.

`npm run lint` erzwingt die Formatierung (2 Spaces, Semikolons, doppelte Anführungszeichen, trailing commas).

### Slash-Command

`src/interactions/commands/<kategorie>/mein-command.js`, der Ordnername ist nur die Kategorie.

```js
import { MessageFlags } from "discord.js";
import { UserError } from "#core/errors.js";
import User from "#models/User.js";

export default {
  name: "mein-command",
  description: "» Macht etwas. ✨",
  type: 1,
  default_member_permissions: "8", // optional
  options: [
    { type: 6, name: "user", description: "Ein Nutzer", required: true },
  ],

  async run(client, interaction) {
    const target = interaction.options.getUser("user");
    const data = await User.findOne({ userID: target.id });
    if (!data) {throw new UserError("> `❌` » Keine Daten gefunden.");}

    await interaction.reply({ content: `${target} hat ${data.donation} € gespendet.`, flags: MessageFlags.Ephemeral });
  },

  // optional
  async autocomplete(interaction) {
    await interaction.respond([{ name: "Beispiel", value: "beispiel" }]);
  },
};
```

Commands werden beim Start automatisch als Guild-Commands registriert. Einträge in `system.disabledCommands` bleiben geladen, werden aber nicht registriert.

### Button, Modal, Select-Menü

`src/interactions/buttons/<bereich>/x.js`, `src/interactions/modals/x.js`, `src/interactions/selectMenus/x.js`

```js
import { MessageFlags } from "discord.js";

export default {
  id: "advent_",   // mit prefix: true passen alle customIds, die so beginnen
  prefix: true,
  async run(client, interaction) {
    const [, day] = interaction.customId.split("_");
    await interaction.reply({ content: `Tag ${day}`, flags: MessageFlags.Ephemeral });
  },
};
```

Eine Datei darf auch ein Array mehrerer Komponenten exportieren.

### Event

```js
import { Events } from "discord.js";

export default {
  name: Events.MessageCreate,
  once: false, // optional
  async execute(client, message) {
    // ...
  },
};
```

### Schedule

`src/schedules/x.js`, startet erst, wenn der Client bereit ist. Überlappende Läufe werden übersprungen.

```js
export default {
  name: "birthday",
  cron: "0 0 * * *",   // oder interval: 30_000 (ms)
  runOnReady: false,   // zusätzlich einmal direkt nach dem Start
  async execute(client) {
    // ...
  },
};
```

### Model

`src/database/models/Name.js`. `collection` ist Pflicht, damit ein Umbenennen nie still eine neue Collection anlegt.

```js
import { defineModel } from "../defineModel.js";

export default defineModel("Note", {
  userId: { type: String, required: true, index: true },
  text: { type: String, default: "" },
}, {
  collection: "notes",
  timestamps: true,
  indexes: [[{ userId: 1, text: 1 }, { unique: true }]],
});
```

Jedes Model hat `findOrCreate(filter, defaults)`. Import immer über den Alias: `import Note from "#models/Note.js";`

### Settings

Alle Rollen, Kanäle, Threads, Tags und Systemwerte stehen gruppiert in `src/config/settings.schema.js`.

```js
import { settings } from "#core/settings.js";

settings.get("channels.support");            // synchron, aus dem Cache
settings.group("levelRoles");                // { level5: "…", level10: "…", … }
await settings.set("coins.max", 500, userId);
await settings.reset("coins.max");
```

Neue Einstellung = ein Eintrag im Schema:

```js
channels: {
  label: "Kanäle",
  keys: {
    meinKanal: channel("123456789012345678", "Beschreibung"),
  },
},
```

Typen: `role`, `channel`, `category`, `thread`, `message`, `user`, `emoji`, `string`, `number`, `boolean`, `roleList`, `channelList`, `stringList`, `json`.

`settings.get()` nie auf Modul-Ebene in eine Konstante schreiben, sonst friert der Wert beim Import ein.

In Discord: `/settings list|get|set|reset`, dazu `/settings twitch …` für Streamer und `/settings emoji …` für das Emoji-Quiz.

### Fehler und Logs

```js
import { UserError, reportError } from "#core/errors.js";
import logger from "#core/logger.js";
import { sendLog } from "#core/discordLog.js";

throw new UserError("> `❌` » Du hast nicht genug Coins.");   // Antwort an den Nutzer, kein Log
await reportError(error, { source: "system:xyz" });           // Konsole + Embed im Fehler-Thread

const log = logger.child("Twitch");
log.info("…");

await sendLog(settings.get("logThreads.moderation"), embed);
```

- Commands, Komponenten, Events und Schedules sind schon gekapselt, ein Fehler bringt den Bot nicht zum Absturz.
- Bekannte Discord-Fehler (Unknown Message, Missing Access, Cannot DM, …) werden nicht als Bot-Fehler gemeldet.
- `SIGINT`/`SIGTERM` fahren sauber herunter.

### Datenbank-Skripte

```bash
node --env-file=.env scripts/db-backup.js name1,name2             # Collections als JSON nach backups/
node --env-file=.env scripts/db-smoke.js                          # Settings laden, Dokumente pro Model zählen
node --env-file=.env scripts/db-cleanup.js                        # ungenutzte Collections auflisten (Dry-Run)
node --env-file=.env scripts/db-cleanup.js --apply name1,name2    # genau diese löschen
```

Die Datenbank wird auch von anderen Bots genutzt: Collections nie löschen, ohne vorher zu prüfen, wer sie braucht.

## Autoren

- **[Red3405](https://github.com/Red3405)**: ursprünglicher Entwickler
- **[vxnsin](https://github.com/vxnsin)**: Rework 2026 (Struktur, Settings-System, Leaderboards), Dashboard, Fußball-Liga und viele Systeme seit 2024
- **[BlackWither17](https://github.com/BlackWither17)** (Jonas): neuer Command-Handler und weitere Arbeit
- **[Alexander Zollner](https://github.com/nichtnichtjemand)**: Season-Pass-Stufen, Textkorrekturen
- **[hypergamer7391](https://github.com/hypergamer7391)**: kleinere Beiträge
- und alle weiteren aus der [Commit-Historie](https://github.com/World-of-Community/WOC-System/commits/main)

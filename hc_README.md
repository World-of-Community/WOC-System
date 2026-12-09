## Authored by others

The "What I did here" section below was written by Alexander Zollner ([@nichtnichtjemand](https://github.com/nichtnichtjemand)) and does not show the full picture, so here is who actually did what, as anyone can check in the commit history.

### What I did ([vxnsin](https://github.com/vxnsin))
- Complete rework of the bot (Oct 2026): new `src/` structure with loaders, central error handling and a stable MongoDB connection. This is why the bot starts without errors.
- Settings system: all role, channel and thread IDs moved out of the code into the database, and all models rebuilt
- One consistent structure for every command, button and modal; leaderboard system rewritten
- Partner application bug fixed (wrong modal ID), deprecated `ephemeral`/`fetchReply` replaced with `MessageFlags`, dependencies updated
- Web dashboard (own repo): settings, emoji quiz, commands, season pass, creator codes and football league in the browser, connected to the bot via Redis
- Football league (Dec 2026): simulated league with 18 clubs and squads, live conference, table, top scorers and coin betting
- Emoji quiz with a riddle pool, hints and coin rewards; flag quiz with all countries, German names and coin rewards
- Twitch live announcements for multiple streamers with role ping; quieter streamer role system
- Giveaways no longer reset leaderboard stats
- Daily stats (joins, leaves, messages, voice), database backup script, auto-update deploy loop
- Earlier (2024): level system, ban database with automatic checks, invite tracker, birthday system, suggestion system, partner system, remind me, player search, auto-delete, command categories, giveaway bot integration

### What Alexander Zollner actually did
- Season pass XP and stage system with premium, gifting, level-up notifications and leaderboard entry (built on the existing `/season-pass` command)
- Grammar and spelling fixes across 19 files
- Follow-up dependency and audit fixes (on top of the update from 14 Oct)
- U18 role removal on the 18th birthday
- ID check for partner application buttons (the original bug was already fixed on 14 Oct)
- Secret scanning workflow, leaderboard winner announcements, weekly message, season event fixes
- Import path fixes in the creator code system

### Who built this bot
- **Red3405**: original developer, about 3,470 commits since 2023
- **vxnsin** ([@vxnsin](https://github.com/vxnsin)): about 600 commits, the 2026 rework, dashboard and football league
- **BlackWither17 / Jonas** ([@BlackWither17](https://github.com/BlackWither17)): about 80 commits, including the new command handler
- **Alexander Zollner** ([@nichtnichtjemand](https://github.com/nichtnichtjemand)): 74 commits, season pass stages
- Smaller contributions: SMG4 / SonicTheHedgehog-git, hypergamer7391, Kilian Bogus, Noah, Nas-Kev and others

---

# Discord bot for WOC

This is a discord bot for the WOC discord server: https://discord.gg/GqnEzjVdH2


I'm sorry that the bot is in german!
It is the Service bot, not the Support bot!

## Features

- Management of Admin Features
<img width="1199" height="423" alt="image" src="https://github.com/user-attachments/assets/35ceb355-d7e3-4f77-a9bb-79067f7d4af2" />

- Funny stuff
<img width="1121" height="849" alt="image" src="https://github.com/user-attachments/assets/0ce3eeb4-f034-4563-9e4d-3c726efd5237" />

- Events (Logic doesn't work yet properly)
<img width="560" height="375" alt="image" src="https://github.com/user-attachments/assets/f0955cdd-824c-4610-9753-145bda8c278c" />

- Giveaways
<img width="793" height="389" alt="image" src="https://github.com/user-attachments/assets/dc97464c-1d62-4682-ac53-2a020ca50217" />

- Leaderboard
<img width="793" height="389" alt="image" src="https://github.com/user-attachments/assets/b032a64e-4c87-410b-94e3-38fdface4884" />

- Birthdays
<img width="903" height="221" alt="image" src="https://github.com/user-attachments/assets/ec0ec7ad-47f6-4683-9223-7a3a83274216" />

- Even more

## Run it
(Set up Discord bot at https://discord.com/developers/home)
1. npm install
2. cp .env.example .env
3. Fill in values
4. npm start

## What I did here
### 1. Seasonpass
What it is: A SeasonPass. You get XP by writing, and with that XP you can buy a new level of the Pass. There is Premium which gives you access to the Premium Stages, and you can donate it to other people with `/seasonpass verschenken`. It is also on the Leaderboard with `/leaderboard kategorie:🎟 - SeasonPass-Stufe`!
### 2. Fix Texts
There were many grammar issues and wrong spelling, so I repaired it. Didn't take that long, but I wanted to mention it.
### 3. 0 Vulnerabilities!
Wasn't that hard, but it is satisfying to see.
<img width="600" height="234" alt="image" src="https://github.com/user-attachments/assets/497565ca-9bbb-4886-95f5-8a7b2b31fe1d" />

### 4. Fix Errors
Since I didn't create the project, many old errors were still here. Now, it starts with no errors and all services run:
<img width="602" height="648" alt="image" src="https://github.com/user-attachments/assets/f88886af-373d-402c-ac35-f76f088e5237" />

### 5. List of smaller things that I did:
- Fixed that the U18 Role didn't deleted itself once you got 18
- Rotated Secrets since there were old ones left because this projects wasn't open source before this week
- Fixed Partner Applications


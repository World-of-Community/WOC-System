## Who built this bot

The "What I did here" section further down was written by Alexander Zollner and only covers his part.
This is what everyone contributed, as anyone can check in the [commit history](https://github.com/World-of-Community/WOC-System/commits/main).

### [Red3405](https://github.com/Red3405)
Original developer, about 3,470 commits since December 2023.
- Built most of the bot's systems: coins and shop, partner system, ban list and unban system, team info and team meetings, online time, invites, advent calendar, advertising, profiles
- First versions of the Twitch, YouTube and streaming systems, leaderboards and the creator code system
- Permissions, help command and ongoing fixes over three years

### [vxnsin](https://github.com/vxnsin)
About 600 commits since 2024.
- Complete rework of the bot (Oct 2026): new `src/` structure with loaders, central error handling and a stable MongoDB connection
- Settings system: all role, channel and thread IDs moved out of the code into the database, all models rebuilt
- One consistent structure for every command, button and modal; leaderboard system rewritten
- Partner application bug fixed, deprecated `ephemeral`/`fetchReply` replaced with `MessageFlags`, dependencies updated
- Web dashboard (own repo) connected to the bot via Redis
- Football league: simulated league with 18 clubs, live conference, table, top scorers and coin betting
- Emoji quiz and flag quiz with coin rewards, Twitch live announcements for multiple streamers, daily stats, backup script, auto-update deploy loop
- 2024: level system, ban database, invite tracker, birthday system, suggestion system, partner system, remind me, player search, auto-delete, command categories

### [BlackWither17](https://github.com/BlackWither17) (Jonas)
About 80 commits since 2025.
- Moved the bot from CommonJS to ESM and wrote the new command handler
- ESLint setup with a CI check, Dependabot, depcheck fixes
- YouTube notifications for new videos, automatically updated Twitch status embed
- Timestamps in the logger, `/birthday set` for admins, fixes for discord.js and mongoose deprecations

### [Alexander Zollner](https://github.com/nichtnichtjemand)
74 commits in Oct and Nov 2026.
- Season pass XP and stage system with premium, gifting, level-up notifications and leaderboard entry
- Grammar and spelling fixes across 19 files
- Dependency and audit fixes, secret scanning workflow
- Leaderboard winner announcements, weekly message, season event fixes
- U18 role removal on the 18th birthday, ID check for partner application buttons, import path fixes

### Further contributors
- [hypergamer7391](https://github.com/hypergamer7391): partner system improvements, leaderboard fixes, AFK fixes, giveaway timer fix
- Kilian Bogus: command blocking, reward system and profile refactor
- SMG4 / SonicTheHedgehog-git: leaderboard, birthday and message update fixes
- Noah, Serial Designation N, Nas-Kev, MaxderRedstoner123 and others: smaller fixes and cleanups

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


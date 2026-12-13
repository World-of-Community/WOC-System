import { EmbedBuilder } from "discord.js";
import { DateTime } from "luxon";
import FootballLeague from "#models/FootballLeague.js";
import FootballTeam from "#models/FootballTeam.js";
import FootballMatch from "#models/FootballMatch.js";
import FootballBet from "#models/FootballBet.js";
import FootballState from "#models/FootballState.js";
import Settings from "#models/Settings.js";
import Coin from "#models/Coin.js";
import { UserError } from "#core/errors.js";
import { settings } from "#core/settings.js";
import logger from "#core/logger.js";
import { SEED_TEAMS } from "./footballSeed.js";

const log = logger.child("Football");

const ZONE = "Europe/Berlin";
const WEEKDAYS = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const SNOWFLAKE = /^\d{17,20}$/;
const PICKS = { home: "Heimsieg", draw: "Unentschieden", away: "Auswärtssieg" };
const HOME_ADVANTAGE = 1.1;
const YELLOWS_PER_TEAM = 1.8;
const REDS_PER_TEAM = 0.08;
const MARGIN = 1.07;
const POSITIONS = ["TW", "AB", "MF", "ST"];
// who scores and who gets booked, by position
const GOAL_WEIGHT = { TW: 0, AB: 1, MF: 3, ST: 6 };
const CARD_WEIGHT = { TW: 0.4, AB: 3, MF: 2, ST: 1 };

const cfg = (key) => settings.get(`football.${key}`);
function pickPlayer(team, weights) {
  const pool = (team.players ?? []).map((p) => ({ p, w: (weights[p.position] ?? 1) * (p.rating ?? 70) })).filter((x) => x.w > 0);
  if (!pool.length) {return team.name;}
  let roll = Math.random() * pool.reduce((sum, x) => sum + x.w, 0);
  for (const x of pool) {
    roll -= x.w;
    if (roll <= 0) {return x.p.name;}
  }
  return pool.at(-1).p.name;
}

// --- pure helpers (no DB, no Discord) ---

// Circle method: every team meets every other once per round, home/away alternating.
export function roundRobin(ids, double = true) {
  const teams = ids.length % 2 ? [...ids, null] : [...ids];
  const rounds = [];
  for (let r = 0; r < teams.length - 1; r += 1) {
    const pairs = [];
    for (let i = 0; i < teams.length / 2; i += 1) {
      const a = teams[i];
      const b = teams[teams.length - 1 - i];
      if (a === null || b === null) {continue;}
      pairs.push(r % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    teams.splice(1, 0, teams.pop());
  }
  return double ? [...rounds, ...rounds.map((pairs) => pairs.map(([a, b]) => [b, a]))] : rounds;
}

// Next `count` kickoff slots from `start` on the configured weekdays and times.
export function buildSlots(start, weekdays, times, count) {
  const days = new Set(weekdays.map((d) => WEEKDAYS.findIndex((w) => w.toLowerCase() === d.trim().toLowerCase()) + 1).filter((d) => d > 0));
  const clock = times.map((t) => t.trim().match(TIME)).filter(Boolean).map((m) => [Number(m[1]), Number(m[2])]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (!days.size || !clock.length) {throw new UserError("Mindestens ein gültiger Wochentag und eine Anstoßzeit (HH:MM) sind nötig.");}

  const slots = [];
  let day = DateTime.fromJSDate(start, { zone: ZONE }).startOf("day");
  while (slots.length < count) {
    if (days.has(day.weekday)) {
      for (const [hour, minute] of clock) {
        const slot = day.set({ hour, minute });
        if (slot.toMillis() > start.getTime() && slots.length < count) {slots.push(slot.toJSDate());}
      }
    }
    day = day.plus({ days: 1 });
  }
  return slots;
}

function expectedGoals(home, away, goalRate) {
  const ratio = Math.max(home.strength, 1) / Math.max(away.strength, 1);
  return {
    home: (goalRate / 2) * ratio ** 0.8 * HOME_ADVANTAGE,
    away: (goalRate / 2) * (1 / ratio) ** 0.8 / HOME_ADVANTAGE,
  };
}

function poisson(lambda, k) {
  let p = Math.exp(-lambda);
  for (let i = 1; i <= k; i += 1) {p *= lambda / i;}
  return p;
}

export function calculateOdds(home, away, goalRate) {
  const xg = expectedGoals(home, away, goalRate);
  const p = { home: 0, draw: 0, away: 0 };
  for (let h = 0; h <= 10; h += 1) {
    for (let a = 0; a <= 10; a += 1) {
      const chance = poisson(xg.home, h) * poisson(xg.away, a);
      p[h > a ? "home" : h < a ? "away" : "draw"] += chance;
    }
  }
  const quote = (chance) => Math.max(1.05, Math.round((1 / (chance * MARGIN)) * 100) / 100);
  return { home: quote(p.home), draw: quote(p.draw), away: quote(p.away) };
}

// Simulates one game minute and returns the new events.
export function simulateMinute(minute, home, away, goalRate) {
  const xg = expectedGoals(home, away, goalRate);
  const events = [];
  for (const [side, team, lambda] of [["home", home, xg.home], ["away", away, xg.away]]) {
    if (Math.random() < lambda / 90) {events.push({ minute, type: "goal", side, player: pickPlayer(team, GOAL_WEIGHT) });}
    if (Math.random() < YELLOWS_PER_TEAM / 90) {events.push({ minute, type: "yellow", side, player: pickPlayer(team, CARD_WEIGHT) });}
    if (Math.random() < REDS_PER_TEAM / 90) {events.push({ minute, type: "red", side, player: pickPlayer(team, CARD_WEIGHT) });}
  }
  return events;
}

export function buildTable(teams, matches) {
  const rows = new Map(teams.map((t) => [String(t._id), {
    id: String(t._id), name: t.name, short: t.short, emoji: t.emoji, color: t.color,
    played: 0, won: 0, draw: 0, lost: 0, goalsFor: 0, goalsAgainst: 0, points: 0, form: [],
  }]));

  const ordered = [...matches].sort((a, b) => new Date(a.kickoff) - new Date(b.kickoff));
  for (const m of ordered) {
    const home = rows.get(String(m.home));
    const away = rows.get(String(m.away));
    if (!home || !away) {continue;}
    const results = [[home, m.homeScore, m.awayScore], [away, m.awayScore, m.homeScore]];
    for (const [row, scored, conceded] of results) {
      row.played += 1;
      row.goalsFor += scored;
      row.goalsAgainst += conceded;
      const outcome = scored > conceded ? "W" : scored < conceded ? "L" : "D";
      if (outcome === "W") {row.won += 1; row.points += 3;}
      if (outcome === "D") {row.draw += 1; row.points += 1;}
      if (outcome === "L") {row.lost += 1;}
      row.form = [...row.form, outcome].slice(-5);
    }
  }

  return [...rows.values()]
    .map((r) => ({ ...r, diff: r.goalsFor - r.goalsAgainst }))
    .sort((a, b) => b.points - a.points || b.diff - a.diff || b.goalsFor - a.goalsFor || a.name.localeCompare(b.name))
    .map((r, i) => ({ rank: i + 1, ...r }));
}

export function topScorers(matches, limit = 10) {
  const goals = new Map();
  for (const m of matches) {
    for (const e of m.events ?? []) {
      if (e.type !== "goal") {continue;}
      const team = String(e.side === "home" ? m.home : m.away);
      const key = `${team}|${e.player}`;
      goals.set(key, { team, player: e.player, goals: (goals.get(key)?.goals ?? 0) + 1 });
    }
  }
  return [...goals.values()].sort((a, b) => b.goals - a.goals || a.player.localeCompare(b.player)).slice(0, limit);
}

export function slugify(name) {
  const slug = String(name).toLowerCase()
    .replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue").replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
    .slice(0, 32);
  return slug || "liga";
}

// --- leagues ---

// Before leagues existed there was one league configured in settings + FootballState "main".
// That becomes league "pro"; teams and matches without a league are moved into it.
async function migrate() {
  await migrateSingleLeague();
  // teams saved by an older dashboard came without a league
  const first = await FootballLeague.findOne().sort({ order: 1, createdAt: 1 }).lean();
  if (first) {
    const moved = await FootballTeam.updateMany({ league: { $in: [null, ""] } }, { $set: { league: first._id } });
    if (moved.modifiedCount) {log.info(`${moved.modifiedCount} team(s) without a league moved into ${first.name}`);}
  }
}

async function migrateSingleLeague() {
  if (await FootballLeague.exists({})) {return;}
  const [legacy, state] = await Promise.all([Settings.findById("football").lean(), FootballState.findById("main").lean()]);
  await FootballLeague.create({
    _id: "pro",
    name: legacy?.leagueName || "Pro League",
    season: state?.season ?? 0,
    liveChannel: legacy?.liveChannel ?? null,
    tableChannel: legacy?.tableChannel ?? null,
    pingRole: legacy?.pingRole ?? null,
    matchdayWeekdays: legacy?.matchdayWeekdays ?? ["Samstag"],
    kickoffTimes: legacy?.kickoffTimes ?? ["20:00"],
    doubleRound: legacy?.doubleRound ?? true,
    tableChannelId: state?.tableChannelId ?? null,
    tableMessageId: state?.tableMessageId ?? null,
    liveMessages: state?.liveMessages ?? {},
    announced: state?.announced ?? [],
  });
  await FootballTeam.updateMany({ league: null }, { $set: { league: "pro" } });
  await FootballMatch.updateMany({ league: null }, { $set: { league: "pro" } });
  log.info("Migrated the single league into league \"pro\"");
}

let migrated = null;
export function ensureLeagues() {
  migrated ??= migrate().catch((error) => {
    migrated = null;
    throw error;
  });
  return migrated;
}

export async function getLeagues() {
  await ensureLeagues();
  return FootballLeague.find().sort({ order: 1, createdAt: 1 });
}

export async function getLeague(id) {
  await ensureLeagues();
  const league = id ? await FootballLeague.findById(id) : await FootballLeague.findOne().sort({ order: 1, createdAt: 1 });
  if (!league) {throw new UserError(id ? "Liga nicht gefunden." : "Es gibt noch keine Liga.");}
  return league;
}

function cleanLeague(input) {
  const name = String(input.name ?? "").trim();
  if (name.length < 2 || name.length > 40) {throw new UserError("Der Liganame muss 2–40 Zeichen lang sein.");}
  const id = (value, what) => {
    if (value === null || value === undefined || value === "") {return null;}
    if (!SNOWFLAKE.test(String(value))) {throw new UserError(`${what} ist keine gültige Discord-ID.`);}
    return String(value);
  };
  const weekdays = (Array.isArray(input.matchdayWeekdays) ? input.matchdayWeekdays : [])
    .map((d) => WEEKDAYS.find((w) => w.toLowerCase() === String(d).trim().toLowerCase()))
    .filter(Boolean);
  const times = (Array.isArray(input.kickoffTimes) ? input.kickoffTimes : []).map((t) => String(t).trim());
  const bad = times.find((t) => !TIME.test(t));
  if (bad) {throw new UserError(`„${bad}“ ist keine gültige Uhrzeit (HH:MM).`);}
  return {
    name,
    emoji: String(input.emoji ?? "🏆").trim().slice(0, 16) || "🏆",
    order: Math.round(Number(input.order ?? 0)) || 0,
    active: input.active !== false,
    liveChannel: id(input.liveChannel, "Der Live-Kanal"),
    tableChannel: id(input.tableChannel, "Der Tabellen-Kanal"),
    pingRole: id(input.pingRole, "Die Ping-Rolle"),
    matchdayWeekdays: [...new Set(weekdays)],
    kickoffTimes: [...new Set(times)].sort(),
    doubleRound: input.doubleRound !== false,
  };
}

export async function saveLeague(input) {
  await ensureLeagues();
  const data = cleanLeague(input);
  if (input.id) {
    const league = await FootballLeague.findByIdAndUpdate(input.id, data, { new: true }).lean();
    if (!league) {throw new UserError("Liga nicht gefunden.");}
    return league;
  }
  const base = slugify(data.name);
  let id = base;
  for (let n = 2; await FootballLeague.exists({ _id: id }); n += 1) {id = `${base}-${n}`;}
  const order = (await FootballLeague.countDocuments()) + 1;
  return (await FootballLeague.create({ _id: id, order, ...data })).toObject();
}

export async function deleteLeague(id) {
  const league = await getLeague(id);
  if (await FootballTeam.exists({ league: league._id })) {
    throw new UserError("In der Liga sind noch Teams. Verschiebe oder lösche sie zuerst.");
  }
  if (await FootballMatch.exists({ league: league._id, status: { $ne: "finished" } })) {
    throw new UserError("Die Liga hat noch ungespielte Partien. Setze die Saison zuerst zurück.");
  }
  await FootballMatch.deleteMany({ league: league._id });
  await FootballLeague.deleteOne({ _id: league._id });
}

async function teamMap() {
  const teams = await FootballTeam.find().lean();
  return new Map(teams.map((t) => [String(t._id), t]));
}

export async function currentTable(league) {
  const [teams, matches] = await Promise.all([
    FootballTeam.find({ league: league._id, active: true }).lean(),
    FootballMatch.find({ league: league._id, season: league.season, status: "finished" }).lean(),
  ]);
  return buildTable(teams, matches);
}

// --- teams (written from the dashboard) ---

function cleanYear(value) {
  if (value === null || value === undefined || value === "") {return null;}
  const year = Math.round(Number(value));
  if (!Number.isFinite(year) || year < 1800 || year > new Date().getFullYear()) {throw new UserError("Das Gründungsjahr muss zwischen 1800 und heute liegen.");}
  return year;
}

function cleanTeam(input) {
  const name = String(input.name ?? "").trim();
  const short = String(input.short ?? "").trim().toUpperCase();
  if (name.length < 2 || name.length > 32) {throw new UserError("Der Teamname muss 2–32 Zeichen lang sein.");}
  if (short.length < 2 || short.length > 4) {throw new UserError("Das Kürzel muss 2–4 Zeichen lang sein.");}
  const strength = Math.round(Number(input.strength ?? 70));
  if (!Number.isFinite(strength) || strength < 1 || strength > 100) {throw new UserError("Die Stärke muss zwischen 1 und 100 liegen.");}
  const color = String(input.color ?? "#ff7b00");
  if (!/^#[0-9a-f]{6}$/i.test(color)) {throw new UserError("Die Farbe muss ein Hex-Wert wie #ff7b00 sein.");}
  const players = (Array.isArray(input.players) ? input.players : []).slice(0, 30).map((p, i) => {
    const playerName = String(p?.name ?? "").trim().slice(0, 40);
    if (!playerName) {throw new UserError(`Spieler ${i + 1} hat keinen Namen.`);}
    const rating = Math.round(Number(p.rating ?? 70));
    return {
      name: playerName,
      position: POSITIONS.includes(p.position) ? p.position : "MF",
      number: Math.max(0, Math.min(99, Math.round(Number(p.number ?? 0)))),
      rating: Number.isFinite(rating) ? Math.max(1, Math.min(100, rating)) : 70,
    };
  });
  return {
    name, short, strength, color, players,
    league: String(input.league ?? ""),
    nickname: String(input.nickname ?? "").trim().slice(0, 32),
    emoji: String(input.emoji ?? "⚽").trim().slice(0, 16) || "⚽",
    stadium: String(input.stadium ?? "").trim().slice(0, 48),
    founded: cleanYear(input.founded),
    description: String(input.description ?? "").trim().slice(0, 1000),
    active: input.active !== false,
  };
}

const playsOpenMatches = (teamId, league) =>
  FootballMatch.exists({ league, status: { $ne: "finished" }, $or: [{ home: teamId }, { away: teamId }] });

export async function saveTeam(input) {
  const data = cleanTeam(input);
  data.league = (await getLeague(data.league))._id;
  const clash = await FootballTeam.findOne({ name: data.name, ...(input.id ? { _id: { $ne: input.id } } : {}) }).lean();
  if (clash) {throw new UserError(`Es gibt bereits ein Team „${data.name}“.`);}
  if (input.id) {
    const before = await FootballTeam.findById(input.id).lean();
    if (!before) {throw new UserError("Team nicht gefunden.");}
    if (before.league !== data.league && await playsOpenMatches(before._id, before.league)) {
      throw new UserError("Das Team spielt noch in der laufenden Saison seiner Liga und kann erst danach wechseln.");
    }
    return FootballTeam.findByIdAndUpdate(input.id, data, { new: true }).lean();
  }
  return (await FootballTeam.create(data)).toObject();
}

export async function deleteTeam(id) {
  const team = await FootballTeam.findById(id).lean();
  if (!team) {return;}
  if (await playsOpenMatches(team._id, team.league)) {
    throw new UserError("Das Team spielt in der laufenden Saison. Setze die Saison zuerst zurück oder deaktiviere das Team.");
  }
  await FootballTeam.findByIdAndDelete(id);
}

// Standard clubs that are not in any league yet go into this one.
export async function seedTeams(leagueId) {
  const league = await getLeague(leagueId);
  const existing = new Set((await FootballTeam.find({}, { name: 1 }).lean()).map((t) => t.name));
  const missing = SEED_TEAMS.filter((t) => !existing.has(t.name)).map((t) => ({ ...t, league: league._id }));
  if (missing.length) {await FootballTeam.insertMany(missing);}
  return missing.length;
}

// --- season ---

export async function generateSeason({ league: leagueId, start } = {}) {
  const league = await getLeague(leagueId);
  if (await FootballMatch.exists({ league: league._id, season: league.season, status: { $ne: "finished" } })) {
    throw new UserError("Die aktuelle Saison läuft noch. Setze sie zuerst zurück.");
  }

  const teams = await FootballTeam.find({ league: league._id, active: true }).lean();
  if (teams.length < 2) {throw new UserError("Für eine Saison braucht es mindestens 2 aktive Teams in der Liga.");}

  const begin = start ? new Date(start) : new Date();
  if (Number.isNaN(begin.getTime())) {throw new UserError("Ungültiges Startdatum.");}

  const shuffled = [...teams].sort(() => Math.random() - 0.5);
  const rounds = roundRobin(shuffled.map((t) => String(t._id)), league.doubleRound);
  const slots = buildSlots(begin, league.matchdayWeekdays, league.kickoffTimes, rounds.length);
  const byId = new Map(teams.map((t) => [String(t._id), t]));
  const season = league.season + 1;

  const matches = rounds.flatMap((pairs, i) => pairs.map(([home, away]) => ({
    league: league._id,
    season,
    matchday: i + 1,
    home,
    away,
    kickoff: slots[i],
    odds: calculateOdds(byId.get(home), byId.get(away), cfg("goalRate")),
  })));
  await FootballMatch.insertMany(matches);

  league.season = season;
  league.liveMessages = {};
  league.announced = [];
  await league.save();
  log.info(`${league.name} season ${season}: ${rounds.length} matchdays, ${matches.length} matches`);
  return { season, matchdays: rounds.length, matches: matches.length, firstKickoff: slots[0], lastKickoff: slots.at(-1) };
}

// Removes everything that has not been played yet and refunds open bets.
export async function resetSeason({ league: leagueId } = {}) {
  const league = await getLeague(leagueId);
  const open = await FootballMatch.find({ league: league._id, season: league.season, status: { $ne: "finished" } }, { _id: 1 }).lean();
  const ids = open.map((m) => m._id);
  const bets = await FootballBet.find({ matchId: { $in: ids }, status: "open" }).lean();
  for (const bet of bets) {
    await Coin.updateOne({ userId: bet.userId }, { $inc: { coins: bet.stake } }, { upsert: true });
  }
  await FootballBet.deleteMany({ matchId: { $in: ids } });
  await FootballMatch.deleteMany({ _id: { $in: ids } });
  return { removed: ids.length, refunded: bets.length };
}

// --- bets ---

export async function placeBet(userId, matchId, pick, stake) {
  if (!cfg("betting")) {throw new UserError("> `❌` » Tipps sind gerade deaktiviert.");}
  if (!PICKS[pick]) {throw new UserError("> `❌` » Ungültiger Tipp.");}
  const amount = Math.floor(stake);
  if (amount < cfg("betMin") || amount > cfg("betMax")) {
    throw new UserError(`> \`❌\` » Der Einsatz muss zwischen **${cfg("betMin")}** und **${cfg("betMax")}** Coins liegen.`);
  }

  const match = await FootballMatch.findById(matchId).catch(() => null);
  if (!match || match.status !== "scheduled" || match.kickoff <= new Date()) {
    throw new UserError("> `❌` » Für dieses Spiel kann nicht mehr getippt werden.");
  }
  if (await FootballBet.exists({ matchId, userId })) {throw new UserError("> `❌` » Du hast auf dieses Spiel schon getippt.");}

  const paid = await Coin.findOneAndUpdate({ userId, coins: { $gte: amount } }, { $inc: { coins: -amount } });
  if (!paid) {throw new UserError("> `❌` » Du hast nicht genug Coins.");}

  try {
    return await FootballBet.create({ matchId, userId, pick, stake: amount, odds: match.odds[pick] });
  } catch (error) {
    await Coin.updateOne({ userId }, { $inc: { coins: amount } });
    throw error.code === 11000 ? new UserError("> `❌` » Du hast auf dieses Spiel schon getippt.") : error;
  }
}

async function settleBets(match) {
  const result = match.homeScore > match.awayScore ? "home" : match.homeScore < match.awayScore ? "away" : "draw";
  const bets = await FootballBet.find({ matchId: match._id, status: "open" });
  for (const bet of bets) {
    const won = bet.pick === result;
    bet.status = won ? "won" : "lost";
    bet.payout = won ? Math.round(bet.stake * bet.odds) : 0;
    await bet.save();
    if (won) {await Coin.updateOne({ userId: bet.userId }, { $inc: { coins: bet.payout } }, { upsert: true });}
  }
}

// --- embeds ---

const label = (team) => `${team?.emoji ?? "⚽"} ${team?.name ?? "?"}`;
const time = (date) => DateTime.fromJSDate(date, { zone: ZONE }).setLocale("de").toFormat("ccc, dd.MM. HH:mm");
const ICONS = { goal: "⚽", yellow: "🟨", red: "🟥" };

export function tableEmbed(league, table) {
  const rows = table.map((r) => {
    const form = r.form.map((f) => ({ W: "🟩", D: "⬜", L: "🟥" })[f]).join("");
    return `\`${String(r.rank).padStart(2)}\` ${r.emoji} **${r.name}** · ${r.points} Pkt · ${r.goalsFor}:${r.goalsAgainst} ${form}`;
  });
  return new EmbedBuilder()
    .setTitle(`\`${league.emoji}\` ${league.name} – Tabelle`)
    .setDescription(rows.join("\n").slice(0, 4000) || "> Noch keine Teams.")
    .setColor("Orange")
    .setFooter({ text: "Wird nach jedem Spiel aktualisiert" })
    .setTimestamp();
}

export function matchdayEmbed(matches, teams, title) {
  const lines = matches.map((m) => {
    const home = teams.get(String(m.home));
    const away = teams.get(String(m.away));
    if (m.status === "scheduled") {
      return `${label(home)} – ${label(away)}\n> \`${m.odds.home.toFixed(2)} | ${m.odds.draw.toFixed(2)} | ${m.odds.away.toFixed(2)}\``;
    }
    const clock = m.status === "live" ? `\`${Math.min(m.minute, 90)}'${m.minute > 90 ? `+${m.minute - 90}` : ""}\`` : "`Ende`";
    const goals = m.events.filter((e) => e.type !== "yellow").map((e) => `${ICONS[e.type]} ${e.minute}' ${e.player}`).join(" · ");
    return `${clock} ${label(home)} **${m.homeScore} : ${m.awayScore}** ${label(away)}${goals ? `\n> ${goals}` : ""}`;
  });
  const live = matches.some((m) => m.status === "live");
  return new EmbedBuilder()
    .setTitle(title)
    .setDescription(lines.join("\n\n").slice(0, 4000) || "> Keine Spiele.")
    .setColor(live ? "Green" : matches.every((m) => m.status === "finished") ? "Grey" : "Orange")
    .setTimestamp();
}

export async function postTable(client, leagueId) {
  const league = typeof leagueId === "object" && leagueId ? leagueId : await getLeague(leagueId);
  const channelId = league.tableChannel;
  if (!channelId) {throw new UserError("Kein Tabellen-Kanal eingestellt.");}
  const channel = await client.channels.fetch(channelId).catch(() => null);
  if (!channel?.isTextBased()) {throw new UserError("Der Tabellen-Kanal ist nicht erreichbar.");}

  const embed = tableEmbed(league, await currentTable(league));
  const old = league.tableChannelId === channelId && league.tableMessageId
    ? await channel.messages.fetch(league.tableMessageId).catch(() => null)
    : null;
  if (old) {
    await old.edit({ embeds: [embed] });
    return;
  }
  const message = await channel.send({ embeds: [embed] });
  league.tableChannelId = channelId;
  league.tableMessageId = message.id;
  await league.save();
}

// --- live loop (schedule) ---

async function liveChannel(client, league) {
  const channel = league.liveChannel ? await client.channels.fetch(league.liveChannel).catch(() => null) : null;
  return channel?.isTextBased() ? channel : null;
}

async function announce(client, league, teams, now) {
  const soon = new Date(now.getTime() + cfg("announceMinutes") * 60_000);
  const upcoming = await FootballMatch.find({ league: league._id, season: league.season, status: "scheduled", kickoff: { $lte: soon } }).sort({ kickoff: 1 }).lean();
  const matchdays = [...new Set(upcoming.map((m) => m.matchday))].filter((d) => !league.announced.includes(d));
  if (!matchdays.length) {return;}

  const channel = await liveChannel(client, league);
  for (const day of matchdays) {
    league.announced.push(day);
    if (!channel) {continue;}
    const matches = upcoming.filter((m) => m.matchday === day);
    const embed = matchdayEmbed(matches, teams, `\`📅\` ${league.name} – ${day}. Spieltag · ${time(matches[0].kickoff)}`);
    if (cfg("betting")) {embed.setFooter({ text: "Jetzt tippen mit /fussball tippen – Quoten: Heim | X | Auswärts" });}
    const ping = league.pingRole;
    await channel.send({ content: ping ? `<@&${ping}>` : undefined, embeds: [embed] }).catch((e) => log.warn("announce failed:", e.message));
  }
  await league.save();
}

async function updateConference(client, league, teams, matchday) {
  const channel = await liveChannel(client, league);
  if (!channel) {return;}
  const matches = await FootballMatch.find({ league: league._id, season: league.season, matchday }).sort({ kickoff: 1 }).lean();
  const done = matches.every((m) => m.status === "finished");
  const title = `${done ? "`🏁` Endstand" : "`🔴` Live-Konferenz"} · ${league.name} – ${matchday}. Spieltag`;
  const embed = matchdayEmbed(matches, teams, title);

  const key = String(matchday);
  const existing = league.liveMessages.get(key);
  const message = existing ? await channel.messages.fetch(existing).catch(() => null) : null;
  if (message) {
    await message.edit({ embeds: [embed] }).catch(() => {});
  } else {
    const sent = await channel.send({ embeds: [embed] }).catch(() => null);
    if (sent) {league.liveMessages.set(key, sent.id);}
  }
}

async function tickLeague(client, league, teams, now) {
  await announce(client, league, teams, now);

  await FootballMatch.updateMany(
    { league: league._id, season: league.season, status: "scheduled", kickoff: { $lte: now } },
    { $set: { status: "live", minute: 0 } },
  );

  const live = await FootballMatch.find({ league: league._id, season: league.season, status: "live" });
  if (!live.length) {return;}

  const duration = Math.max(1, cfg("matchDuration")) * 60_000;
  const goalRate = cfg("goalRate");
  const touched = new Set();
  let finished = false;

  for (const match of live) {
    if (!match.stoppage) {match.stoppage = 1 + Math.floor(Math.random() * 5);}
    const total = 90 + match.stoppage;
    const target = Math.min(total, Math.floor(((now - match.kickoff) / duration) * total));
    const home = teams.get(String(match.home));
    const away = teams.get(String(match.away));

    for (let minute = match.minute + 1; minute <= target; minute += 1) {
      for (const event of simulateMinute(minute, home, away, goalRate)) {
        match.events.push(event);
        if (event.type === "goal") {match[event.side === "home" ? "homeScore" : "awayScore"] += 1;}
      }
    }
    if (target > match.minute) {
      match.minute = target;
      touched.add(match.matchday);
    }
    if (target >= total) {
      match.status = "finished";
      match.finishedAt = now;
      finished = true;
    }
    await match.save();
    if (match.status === "finished") {await settleBets(match);}
  }

  for (const day of touched) {await updateConference(client, league, teams, day);}
  await league.save();
  if (!finished) {return;}
  if (league.tableChannel) {await postTable(client, league).catch((e) => log.warn("table update failed:", e.message));}
  if (!(await FootballMatch.exists({ league: league._id, season: league.season, status: { $ne: "finished" } }))) {
    await announceChampion(client, league, teams);
  }
}

export async function tick(client) {
  if (!cfg("enabled")) {return;}
  const now = new Date();
  const leagues = await getLeagues();
  if (!leagues.some((l) => l.active)) {return;}
  const teams = await teamMap();
  for (const league of leagues) {
    if (!league.active) {continue;}
    await tickLeague(client, league, teams, now).catch((e) => log.warn(`${league.name}: ${e.message}`));
  }
}

async function announceChampion(client, league, teams) {
  const channel = await liveChannel(client, league);
  const matches = await FootballMatch.find({ league: league._id, season: league.season }).lean();
  const leagueTeams = [...teams.values()].filter((t) => t.league === league._id && t.active !== false);
  const [champion] = buildTable(leagueTeams, matches.filter((m) => m.status === "finished"));
  if (!channel || !champion) {return;}
  const [scorer] = topScorers(matches, 1);
  const lines = [
    `> Die Saison ${league.season} der **${league.name}** ist vorbei.`,
    `> **${champion.points}** Punkte · ${champion.won} Siege · ${champion.goalsFor}:${champion.goalsAgainst} Tore`,
  ];
  if (scorer) {lines.push(`> \`👟\` Torschützenkönig: **${scorer.player}** (${teams.get(scorer.team)?.short ?? "?"}) mit **${scorer.goals}** Toren`);}
  const embed = new EmbedBuilder()
    .setTitle(`\`🏆\` ${champion.emoji} ${champion.name} ist Meister!`)
    .setDescription(lines.join("\n"))
    .setColor("Gold");
  await channel.send({ embeds: [embed] }).catch((e) => log.warn("champion post failed:", e.message));
}

export { PICKS, WEEKDAYS };

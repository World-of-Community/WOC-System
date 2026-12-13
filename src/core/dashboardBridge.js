import Redis from "ioredis";
import { ChannelType, Events } from "discord.js";
import { env } from "#config";
import logger from "./logger.js";
import { loadSettings, setSetting, resetSetting } from "./settings.js";
import { SETTINGS_SCHEMA } from "#config/settings.schema.js";
import { KEYS, COMMANDS, SNAPSHOT_INTERVAL, SNAPSHOT_TTL } from "#config/dashboardProtocol.js";
import { reviewSuggestion, syncReviewMessage } from "#systems/emojiQuiz.js";
import { deleteLeague, deleteTeam, generateSeason, placeBet, postTable, resetSeason, saveLeague, saveTeam, seedTeams } from "#systems/football.js";
import { cancelTransfer, createTransfer, decideTransfer } from "#systems/footballTransfers.js";
import Coin from "#models/Coin.js";
import registerCommands from "../loaders/registerCommands.js";

const log = logger.child("Dashboard");

let pub = null;
let sub = null;
let timer = null;

function buildSnapshot(client) {
  const guild = client.guilds.cache.get(env.discord.guildId);
  return {
    updatedAt: Date.now(),
    ready: client.isReady(),
    startedAt: client.readyTimestamp,
    ping: client.ws.ping,
    user: client.user ? { id: client.user.id, tag: client.user.tag, avatar: client.user.displayAvatarURL() } : null,
    guild: guild ? {
      id: guild.id,
      name: guild.name,
      icon: guild.iconURL(),
      memberCount: guild.memberCount,
    } : null,
    roles: guild ? guild.roles.cache
      .filter((r) => r.id !== guild.id)
      .map((r) => ({ id: r.id, name: r.name, color: r.hexColor, position: r.position }))
      .sort((a, b) => b.position - a.position) : [],
    channels: guild ? guild.channels.cache
      .map((c) => ({ id: c.id, name: c.name, type: ChannelType[c.type], parentId: c.parentId ?? null }))
      .sort((a, b) => a.name.localeCompare(b.name)) : [],
    commands: [...client.slashCommands.values()].map((c) => ({
      name: c.name,
      description: c.description ?? "",
      category: c.category ?? "",
    })),
  };
}

async function publishSnapshot(client) {
  if (pub?.status !== "ready") {return;}
  try {
    await pub.set(KEYS.snapshot, JSON.stringify(buildSnapshot(client)), "EX", SNAPSHOT_TTL);
  } catch (error) {
    log.warn("Snapshot failed:", error.message);
  }
}

const HANDLERS = {
  async [COMMANDS.settingsReload]() {
    await loadSettings();
    return { ok: true };
  },

  // validation and cache update stay in the bot; the dashboard only sends the raw value
  async [COMMANDS.settingsSet](_client, { path, value, reset, updatedBy }) {
    const saved = reset ? await resetSetting(path, updatedBy) : await setSetting(path, value, updatedBy);
    return { ok: true, value: saved };
  },

  async [COMMANDS.commandsSync](client) {
    await loadSettings();
    await registerCommands(client);
    return { ok: true };
  },

  // names and avatars for ids shown in the dashboard (leaderboards); unknown ids are left out
  async [COMMANDS.usersResolve](client, { ids }) {
    const guild = client.guilds.cache.get(env.discord.guildId);
    const users = {};
    await Promise.all([...new Set(ids ?? [])].slice(0, 100).map(async (id) => {
      const member = await guild?.members.fetch(id).catch(() => null);
      const user = member?.user ?? await client.users.fetch(id).catch(() => null);
      if (!user) {return;}
      users[id] = { name: member?.displayName ?? user.globalName ?? user.username, avatar: (member ?? user).displayAvatarURL({ size: 64 }) };
    }));
    return { ok: true, users };
  },

  async [COMMANDS.emojiQuizReview](client, { suggestionId, accept, reviewerId, reviewerName }) {
    const suggestion = await reviewSuggestion(client, suggestionId, Boolean(accept), reviewerId);
    await syncReviewMessage(client, suggestion, Boolean(accept), reviewerName);
    return { ok: true, status: suggestion.status };
  },

  async [COMMANDS.footballTeamSave](_client, { team }) {
    return { ok: true, team: await saveTeam(team ?? {}) };
  },

  async [COMMANDS.footballTeamDelete](_client, { id }) {
    await deleteTeam(id);
    return { ok: true };
  },

  async [COMMANDS.footballTeamsSeed](_client, { league }) {
    return { ok: true, added: await seedTeams(league) };
  },

  async [COMMANDS.footballSeasonGenerate](_client, { league, start }) {
    return { ok: true, ...(await generateSeason({ league, start })) };
  },

  async [COMMANDS.footballSeasonReset](_client, { league }) {
    return { ok: true, ...(await resetSeason({ league })) };
  },

  async [COMMANDS.footballTablePost](client, { league }) {
    await postTable(client, league);
    return { ok: true };
  },

  async [COMMANDS.footballLeagueSave](_client, { league }) {
    return { ok: true, league: await saveLeague(league ?? {}) };
  },

  async [COMMANDS.footballLeagueDelete](_client, { id }) {
    await deleteLeague(id);
    return { ok: true };
  },

  async [COMMANDS.footballTransferCreate](client, { transfer }) {
    return { ok: true, transfer: await createTransfer(client, transfer ?? {}) };
  },

  async [COMMANDS.footballTransferDecide](client, { id, accept }) {
    return { ok: true, transfer: await decideTransfer(client, id, accept) };
  },

  async [COMMANDS.footballTransferCancel](client, { id }) {
    await cancelTransfer(client, id);
    return { ok: true };
  },

  // from the public betting page: the dashboard only passes on the Discord id it verified via OAuth
  async [COMMANDS.footballBetPlace](client, { userId, matchId, pick, stake }) {
    const guild = client.guilds.cache.get(env.discord.guildId);
    const member = guild ? await guild.members.fetch(String(userId)).catch(() => null) : null;
    if (!member) {return { ok: false, error: "Nur Mitglieder des Discord-Servers können tippen." };}
    const bet = await placeBet(member.id, matchId, pick, Number(stake));
    const wallet = await Coin.findOne({ userId: member.id }).lean();
    return { ok: true, bet: { id: String(bet._id), pick: bet.pick, stake: bet.stake, odds: bet.odds }, coins: wallet?.coins ?? 0 };
  },
};

async function handleMessage(client, raw) {
  let request;
  try {
    request = JSON.parse(raw);
  } catch {
    return;
  }

  const handler = HANDLERS[request.type];
  let result;
  if (!handler) {
    result = { ok: false, error: `Unknown command "${request.type}"` };
  } else {
    try {
      result = await handler(client, request.payload ?? {});
    } catch (error) {
      log.warn(`${request.type} failed: ${error.message}`);
      result = { ok: false, error: error.message };
    }
  }

  await pub.set(KEYS.result(request.id), JSON.stringify(result), "EX", 60).catch(() => {});
}

export async function startDashboardBridge(client) {
  if (!env.redis.url) {
    log.info("REDIS_URL not set – dashboard bridge disabled");
    return;
  }

  pub = new Redis(env.redis.url, { maxRetriesPerRequest: 3 });
  // null: the subscribe waits for a connection instead of giving up, ioredis resubscribes after reconnects
  sub = new Redis(env.redis.url, { maxRetriesPerRequest: null });
  // ioredis retries on its own; one warning per minute is enough
  let lastWarn = 0;
  pub.on("error", (error) => {
    if (Date.now() - lastWarn < 60_000) {return;}
    lastWarn = Date.now();
    log.warn(`Redis: ${error.message || error.code} – retrying in the background`);
  });
  sub.on("error", () => {});

  sub.on("message", (_channel, raw) => { handleMessage(client, raw); });
  sub.subscribe(KEYS.commandChannel).catch((error) => log.warn("Subscribe failed:", error.message));

  // runs on every (re)connect, so a Redis restart doesn't leave the dashboard without data
  let connectedOnce = false;
  pub.on("ready", async () => {
    // the dashboard builds its settings page from this, so it never needs the bot's code
    await pub.set(KEYS.schema, JSON.stringify(SETTINGS_SCHEMA)).catch(() => {});
    await publishSnapshot(client);
    log.success(connectedOnce ? "Bridge reconnected" : "Bridge connected");
    connectedOnce = true;
  });

  client.on(Events.ClientReady, () => publishSnapshot(client));
  timer = setInterval(() => publishSnapshot(client), SNAPSHOT_INTERVAL);
  timer.unref();
}

export async function stopDashboardBridge() {
  clearInterval(timer);
  await Promise.allSettled([pub?.quit(), sub?.quit()]);
}

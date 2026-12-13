import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder } from "discord.js";
import { DateTime } from "luxon";
import FootballTransfer from "#models/FootballTransfer.js";
import FootballTeam from "#models/FootballTeam.js";
import FootballLeague from "#models/FootballLeague.js";
import { UserError } from "#core/errors.js";
import { settings } from "#core/settings.js";
import logger from "#core/logger.js";
import { ensureLeagues } from "./football.js";

const log = logger.child("Transfers");

export const VOTE_VALUES = [0, 25, 50, 75, 100];
export const VOTE_PREFIX = "fbtransfer_";
const ZONE = "Europe/Berlin";
const POSITION_NAMES = { TW: "Torwart", AB: "Abwehr", MF: "Mittelfeld", ST: "Sturm" };

const until = (date) => DateTime.fromJSDate(date, { zone: ZONE }).setLocale("de").toFormat("ccc, dd.MM. HH:mm");

export function averageVote(transfer) {
  const values = [...(transfer.votes?.values?.() ?? Object.values(transfer.votes ?? {}))];
  if (!values.length) {return null;}
  return Math.round(values.reduce((sum, v) => sum + v, 0) / values.length);
}

const voteCount = (transfer) => (transfer.votes?.size ?? Object.keys(transfer.votes ?? {}).length);

function bar(percent) {
  const filled = Math.round((percent ?? 0) / 10);
  return "🟧".repeat(filled) + "⬛".repeat(10 - filled);
}

export function transferEmbed(transfer, from, to) {
  const avg = averageVote(transfer);
  const count = voteCount(transfer);
  const p = transfer.player;
  const lines = [
    `**${p.name}** · ${POSITION_NAMES[p.position] ?? p.position} · Stärke ${p.rating}`,
    `${from?.emoji ?? "⚽"} ${from?.name ?? "?"}  ➜  ${to?.emoji ?? "⚽"} ${to?.name ?? "?"}`,
  ];
  if (transfer.note) {lines.push("", `> ${transfer.note}`);}
  lines.push("", `${bar(avg)} **${avg ?? "–"} %**`, `-# ${count} ${count === 1 ? "Stimme" : "Stimmen"}`);

  const embed = new EmbedBuilder().setColor(to?.color ?? "Orange").setTimestamp(transfer.createdAt);
  if (transfer.status === "voting") {
    embed.setTitle("`🔁` Transfer-Gerücht")
      .setDescription(lines.join("\n"))
      .setFooter({ text: `Wie wahrscheinlich ist der Wechsel? Abstimmung bis ${until(transfer.closesAt)}` });
  } else if (transfer.status === "closed") {
    embed.setTitle("`⏳` Abstimmung beendet").setDescription(`${lines.join("\n")}\n\nDie Entscheidung fällt in Kürze.`).setColor("Grey");
  } else if (transfer.status === "done") {
    embed.setTitle("`✅` Transfer perfekt!").setDescription(`${lines.join("\n")}\n\n${p.name} spielt ab sofort für **${to?.name ?? "?"}**.`).setColor("Green");
  } else if (transfer.status === "failed") {
    embed.setTitle("`❌` Wechsel geplatzt").setDescription(`${lines.join("\n")}\n\n${transfer.reason || `${p.name} bleibt bei ${from?.name ?? "?"}.`}`).setColor("Red");
  } else {
    embed.setTitle("`🚫` Gerücht zurückgezogen").setDescription(lines.join("\n")).setColor("Grey");
  }
  return embed;
}

export function voteButtons(transfer, disabled = false) {
  return new ActionRowBuilder().addComponents(VOTE_VALUES.map((value) => new ButtonBuilder()
    .setCustomId(`${VOTE_PREFIX}${transfer._id}_${value}`)
    .setLabel(`${value} %`)
    .setStyle(value >= 75 ? ButtonStyle.Success : value <= 25 ? ButtonStyle.Danger : ButtonStyle.Secondary)
    .setDisabled(disabled)));
}

async function teamsOf(transfer) {
  const [from, to] = await Promise.all([FootballTeam.findById(transfer.from).lean(), FootballTeam.findById(transfer.to).lean()]);
  return { from, to };
}

async function transferChannel(client, leagueId) {
  const league = await FootballLeague.findById(leagueId).lean();
  const id = settings.get("football.transferChannel") || league?.liveChannel;
  const channel = id ? await client.channels.fetch(id).catch(() => null) : null;
  return channel?.isTextBased() ? channel : null;
}

// Re-renders the Discord message of a transfer (embed + buttons).
export async function refreshMessage(client, transfer) {
  if (!transfer.channelId || !transfer.messageId) {return;}
  const channel = await client.channels.fetch(transfer.channelId).catch(() => null);
  const message = channel?.isTextBased() ? await channel.messages.fetch(transfer.messageId).catch(() => null) : null;
  if (!message) {return;}
  const { from, to } = await teamsOf(transfer);
  await message.edit({
    embeds: [transferEmbed(transfer, from, to)],
    components: transfer.status === "voting" ? [voteButtons(transfer)] : [],
  }).catch(() => {});
}

export async function createTransfer(client, input) {
  await ensureLeagues();
  const from = await FootballTeam.findById(input.from).lean().catch(() => null);
  const to = await FootballTeam.findById(input.to).lean().catch(() => null);
  if (!from || !to) {throw new UserError("Verein nicht gefunden.");}
  if (String(from._id) === String(to._id)) {throw new UserError("Abgebender und aufnehmender Verein sind gleich.");}
  const player = from.players.find((p) => p.name === String(input.player ?? ""));
  if (!player) {throw new UserError("Der Spieler steht nicht im Kader des Vereins.");}
  if (await FootballTransfer.exists({ "player.name": player.name, from: from._id, status: { $in: ["voting", "closed"] } })) {
    throw new UserError(`Für ${player.name} läuft schon ein Gerücht.`);
  }
  const hours = Math.round(Number(input.hours ?? 24));
  if (!Number.isFinite(hours) || hours < 1 || hours > 24 * 14) {throw new UserError("Die Abstimmung muss zwischen 1 Stunde und 14 Tagen laufen.");}

  const transfer = await FootballTransfer.create({
    league: from.league,
    player: { name: player.name, position: player.position, number: player.number, rating: player.rating },
    from: from._id,
    to: to._id,
    note: String(input.note ?? "").trim().slice(0, 300),
    autoRoll: input.autoRoll !== false,
    closesAt: new Date(Date.now() + hours * 3_600_000),
    createdBy: input.createdBy ?? null,
  });

  const channel = await transferChannel(client, from.league);
  if (channel) {
    const message = await channel.send({ embeds: [transferEmbed(transfer, from, to)], components: [voteButtons(transfer)] }).catch((e) => {
      log.warn("posting rumour failed:", e.message);
      return null;
    });
    if (message) {
      transfer.channelId = channel.id;
      transfer.messageId = message.id;
      await transfer.save();
    }
  }
  return transfer.toObject();
}

export async function vote(transferId, userId, value) {
  if (!VOTE_VALUES.includes(value)) {throw new UserError("> `❌` » Ungültige Stimme.");}
  const transfer = await FootballTransfer.findOneAndUpdate(
    { _id: transferId, status: "voting", closesAt: { $gt: new Date() } },
    { $set: { [`votes.${userId}`]: value } },
    { new: true },
  ).catch(() => null);
  if (!transfer) {throw new UserError("> `❌` » Die Abstimmung ist schon beendet.");}
  return transfer;
}

// Moves the player into the new squad; keeps the shirt number unless it is taken there.
async function movePlayer(transfer) {
  const from = await FootballTeam.findById(transfer.from);
  const to = await FootballTeam.findById(transfer.to);
  if (!from || !to) {return "Einer der Vereine existiert nicht mehr.";}
  const index = from.players.findIndex((p) => p.name === transfer.player.name);
  if (index < 0) {return `${transfer.player.name} steht nicht mehr im Kader von ${from.name}.`;}
  if (to.players.length >= 30) {return `Der Kader von ${to.name} ist voll.`;}
  const [player] = from.players.splice(index, 1);
  const taken = new Set(to.players.map((p) => p.number));
  let number = player.number;
  if (taken.has(number)) {number = Array.from({ length: 99 }, (_, i) => i + 1).find((n) => !taken.has(n)) ?? 0;}
  to.players.push({ name: player.name, position: player.position, number, rating: player.rating });
  await from.save();
  await to.save();
  return null;
}

async function finish(client, transfer, accept, reason = "") {
  if (accept) {
    const problem = await movePlayer(transfer);
    transfer.status = problem ? "failed" : "done";
    transfer.reason = problem ?? "";
  } else {
    transfer.status = "failed";
    transfer.reason = reason;
  }
  transfer.closedAt ??= new Date();
  await transfer.save();
  await refreshMessage(client, transfer);
  log.info(`${transfer.player.name}: ${transfer.status}${transfer.reason ? ` (${transfer.reason})` : ""}`);
}

// Runs every minute: closes finished votes and rolls the ones on autoRoll.
export async function closeDueTransfers(client) {
  const due = await FootballTransfer.find({ status: "voting", closesAt: { $lte: new Date() } });
  for (const transfer of due) {
    transfer.chance = averageVote(transfer) ?? 0;
    transfer.closedAt = new Date();
    if (!transfer.autoRoll) {
      transfer.status = "closed";
      await transfer.save();
      await refreshMessage(client, transfer);
      continue;
    }
    transfer.roll = Math.floor(Math.random() * 100);
    const accepted = transfer.roll < transfer.chance;
    await finish(client, transfer, accepted, accepted ? "" : `Die Community lag bei ${transfer.chance} %, das Los hat gegen den Wechsel entschieden.`);
  }
}

export async function decideTransfer(client, id, accept) {
  const transfer = await FootballTransfer.findById(id);
  if (!transfer) {throw new UserError("Transfer nicht gefunden.");}
  if (!["voting", "closed"].includes(transfer.status)) {throw new UserError("Über diesen Transfer wurde schon entschieden.");}
  transfer.chance ??= averageVote(transfer);
  await finish(client, transfer, Boolean(accept), accept ? "" : "Der Wechsel wurde abgesagt.");
  return transfer.toObject();
}

export async function cancelTransfer(client, id) {
  const transfer = await FootballTransfer.findById(id);
  if (!transfer) {throw new UserError("Transfer nicht gefunden.");}
  if (!["voting", "closed"].includes(transfer.status)) {throw new UserError("Über diesen Transfer wurde schon entschieden.");}
  transfer.status = "cancelled";
  transfer.closedAt = new Date();
  await transfer.save();
  await refreshMessage(client, transfer);
}

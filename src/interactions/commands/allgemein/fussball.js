import { EmbedBuilder, MessageFlags } from "discord.js";
import { DateTime } from "luxon";
import FootballTeam from "#models/FootballTeam.js";
import FootballMatch from "#models/FootballMatch.js";
import FootballBet from "#models/FootballBet.js";
import { UserError } from "#core/errors.js";
import { settings } from "#core/settings.js";
import { PICKS, currentTable, getState, matchdayEmbed, placeBet, tableEmbed, topScorers } from "#systems/football.js";

const ZONE = "Europe/Berlin";
const STATUS = { open: "⏳", won: "✅", lost: "❌" };
const POSITION_ORDER = [["TW", "Tor"], ["AB", "Abwehr"], ["MF", "Mittelfeld"], ["ST", "Sturm"]];

const kickoff = (date) => DateTime.fromJSDate(date, { zone: ZONE }).setLocale("de").toFormat("ccc, dd.MM. HH:mm");

async function teamMap() {
  const teams = await FootballTeam.find().lean();
  return new Map(teams.map((t) => [String(t._id), t]));
}

async function showMatchday(interaction, number) {
  const state = await getState();
  let matchday = number;
  if (!matchday) {
    const next = await FootballMatch.findOne({ season: state.season, status: { $ne: "finished" } }).sort({ kickoff: 1 }).lean();
    const last = await FootballMatch.findOne({ season: state.season }).sort({ matchday: -1 }).lean();
    matchday = next?.matchday ?? last?.matchday;
  }
  const matches = matchday ? await FootballMatch.find({ season: state.season, matchday }).sort({ kickoff: 1 }).lean() : [];
  if (!matches.length) {throw new UserError("> `❌` » Dieser Spieltag existiert nicht.");}

  const title = `\`📅\` ${settings.get("football.leagueName")} – ${matchday}. Spieltag · ${kickoff(matches[0].kickoff)}`;
  await interaction.reply({ embeds: [matchdayEmbed(matches, await teamMap(), title)] });
}

async function showClub(interaction, teamId) {
  const team = await FootballTeam.findById(teamId).lean().catch(() => null);
  if (!team) {throw new UserError("> `❌` » Team nicht gefunden.");}
  const row = (await currentTable()).find((r) => r.id === String(team._id));
  const state = await getState();
  const next = await FootballMatch.findOne({ season: state.season, status: "scheduled", $or: [{ home: team._id }, { away: team._id }] }).sort({ kickoff: 1 }).lean();
  const teams = await teamMap();

  const embed = new EmbedBuilder()
    .setTitle(`${team.emoji} ${team.name}${team.nickname ? ` – ${team.nickname}` : ""}`)
    .setDescription([
      `> \`🏟️\` ${team.stadium || "Kein Stadion"} · Stärke **${team.strength}**`,
      ...POSITION_ORDER.map(([position, title]) => {
        const names = team.players.filter((p) => p.position === position).map((p) => `\`${p.number}\` ${p.name}`).join(", ");
        return names ? `> **${title}:** ${names}` : null;
      }).filter(Boolean),
    ].join("\n"))
    .setColor(team.color)
    .addFields(
      { name: "`🏆` Platz", value: row ? `${row.rank}.` : "–", inline: true },
      { name: "`📊` Punkte", value: row ? `${row.points}` : "0", inline: true },
      { name: "`⚽` Tore", value: row ? `${row.goalsFor}:${row.goalsAgainst}` : "0:0", inline: true },
      { name: "`📈` Bilanz", value: row ? `${row.won} S · ${row.draw} U · ${row.lost} N` : "–", inline: true },
      { name: "`📉` Form", value: row?.form.map((f) => ({ W: "🟩", D: "⬜", L: "🟥" })[f]).join("") || "–", inline: true },
    );
  if (next) {
    const opponent = teams.get(String(String(next.home) === String(team._id) ? next.away : next.home));
    embed.addFields({ name: "`📅` Nächstes Spiel", value: `gegen ${opponent?.emoji ?? ""} ${opponent?.name ?? "?"} · ${kickoff(next.kickoff)}` });
  }
  await interaction.reply({ embeds: [embed] });
}

async function showScorers(interaction) {
  const state = await getState();
  const matches = await FootballMatch.find({ season: state.season, status: { $ne: "scheduled" } }, { home: 1, away: 1, events: 1 }).lean();
  const scorers = topScorers(matches, 15);
  if (!scorers.length) {throw new UserError("> `❌` » Diese Saison ist noch kein Tor gefallen.");}
  const teams = await teamMap();
  const lines = scorers.map((s, i) => `\`${String(i + 1).padStart(2)}\` **${s.player}** · ${teams.get(s.team)?.emoji ?? ""} ${teams.get(s.team)?.short ?? "?"} · **${s.goals}** ${s.goals === 1 ? "Tor" : "Tore"}`);
  await interaction.reply({
    embeds: [new EmbedBuilder().setTitle(`\`👟\` ${settings.get("football.leagueName")} – Torjäger`).setDescription(lines.join("\n")).setColor("Orange")],
  });
}

async function showBets(interaction) {
  const bets = await FootballBet.find({ userId: interaction.user.id }).sort({ createdAt: -1 }).limit(10).lean();
  if (!bets.length) {throw new UserError("> `❌` » Du hast noch nicht getippt.");}
  const matches = new Map((await FootballMatch.find({ _id: { $in: bets.map((b) => b.matchId) } }).lean()).map((m) => [String(m._id), m]));
  const teams = await teamMap();

  const lines = bets.map((b) => {
    const m = matches.get(String(b.matchId));
    const pair = m ? `${teams.get(String(m.home))?.short ?? "?"} – ${teams.get(String(m.away))?.short ?? "?"}` : "Spiel gelöscht";
    const score = m && m.status !== "scheduled" ? ` (${m.homeScore}:${m.awayScore})` : "";
    const result = b.status === "won" ? ` · **+${b.payout}**` : "";
    return `${STATUS[b.status]} ${pair}${score} · ${PICKS[b.pick]} @ ${b.odds.toFixed(2)} · ${b.stake} Coins${result}`;
  });
  await interaction.reply({
    embeds: [new EmbedBuilder().setTitle("`🎟️` Deine Tipps").setDescription(lines.join("\n")).setColor("Orange")],
    flags: MessageFlags.Ephemeral,
  });
}

export default {
  name: "fussball",
  description: "» Die Fußball-Liga: Tabelle, Spieltage, Clubs und Tipps. ⚽",
  type: 1,
  options: [
    { type: 1, name: "tabelle", description: "Zeigt die aktuelle Tabelle" },
    { type: 1, name: "torjaeger", description: "Zeigt die besten Torschützen der Saison" },
    {
      type: 1,
      name: "spieltag",
      description: "Zeigt einen Spieltag (ohne Nummer: den nächsten)",
      options: [{ type: 4, name: "nummer", description: "Spieltag", required: false, min_value: 1 }],
    },
    {
      type: 1,
      name: "club",
      description: "Zeigt das Profil eines Clubs",
      options: [{ type: 3, name: "team", description: "Team", required: true, autocomplete: true }],
    },
    {
      type: 1,
      name: "tippen",
      description: "Tippt mit Coins auf ein kommendes Spiel",
      options: [
        { type: 3, name: "spiel", description: "Spiel", required: true, autocomplete: true },
        {
          type: 3,
          name: "tipp",
          description: "Dein Tipp",
          required: true,
          choices: Object.entries(PICKS).map(([value, name]) => ({ name, value })),
        },
        { type: 4, name: "einsatz", description: "Einsatz in Coins", required: true, min_value: 1 },
      ],
    },
    { type: 1, name: "tipps", description: "Zeigt deine letzten Tipps" },
  ],

  async run(client, interaction) {
    const sub = interaction.options.getSubcommand();

    if (sub === "tabelle") {
      await interaction.reply({ embeds: [tableEmbed(await currentTable())] });
      return;
    }
    if (sub === "spieltag") {
      await showMatchday(interaction, interaction.options.getInteger("nummer"));
      return;
    }
    if (sub === "club") {
      await showClub(interaction, interaction.options.getString("team"));
      return;
    }
    if (sub === "torjaeger") {
      await showScorers(interaction);
      return;
    }
    if (sub === "tipps") {
      await showBets(interaction);
      return;
    }

    const bet = await placeBet(
      interaction.user.id,
      interaction.options.getString("spiel"),
      interaction.options.getString("tipp"),
      interaction.options.getInteger("einsatz"),
    );
    await interaction.reply({
      content: `> \`✅\` » Tipp gespeichert: **${PICKS[bet.pick]}** @ ${bet.odds.toFixed(2)} mit **${bet.stake}** Coins. Möglicher Gewinn: **${Math.round(bet.stake * bet.odds)}** Coins.`,
      flags: MessageFlags.Ephemeral,
    });
  },

  async autocomplete(interaction) {
    const focused = interaction.options.getFocused(true);
    const query = String(focused.value).toLowerCase();
    const teams = await teamMap();

    if (focused.name === "team") {
      const choices = [...teams.values()]
        .filter((t) => t.name.toLowerCase().includes(query) || t.short.toLowerCase().includes(query))
        .slice(0, 25)
        .map((t) => ({ name: `${t.emoji} ${t.name}`.slice(0, 100), value: String(t._id) }));
      await interaction.respond(choices);
      return;
    }

    const state = await getState();
    const matches = await FootballMatch.find({ season: state.season, status: "scheduled", kickoff: { $gt: new Date() } }).sort({ kickoff: 1 }).limit(50).lean();
    const choices = matches
      .map((m) => {
        const home = teams.get(String(m.home));
        const away = teams.get(String(m.away));
        return { name: `${home?.name ?? "?"} – ${away?.name ?? "?"} · ${kickoff(m.kickoff)}`.slice(0, 100), value: String(m._id) };
      })
      .filter((c) => c.name.toLowerCase().includes(query))
      .slice(0, 25);
    await interaction.respond(choices);
  },
};

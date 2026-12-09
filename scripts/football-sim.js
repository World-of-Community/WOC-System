/* eslint-disable no-console */
// Offline check of the league logic: fixtures, slots, odds and a simulated season. No DB, no Discord.
import { loadDefaultsOnly } from "../src/core/settings.js";
import { buildSlots, buildTable, calculateOdds, roundRobin, simulateMinute, topScorers } from "../src/systems/football.js";
import { SEED_TEAMS } from "../src/systems/footballSeed.js";

loadDefaultsOnly();
const teams = SEED_TEAMS.map((t, i) => ({ ...t, _id: `t${i}` }));
const rounds = roundRobin(teams.map((t) => t._id), true);

const pairs = new Set();
for (const round of rounds) {
  const seen = new Set();
  for (const [a, b] of round) {
    if (seen.has(a) || seen.has(b)) {throw new Error("team twice on one matchday");}
    seen.add(a); seen.add(b);
    if (pairs.has(`${a}-${b}`)) {throw new Error(`duplicate fixture ${a}-${b}`);}
    pairs.add(`${a}-${b}`);
  }
}
console.log(`matchdays ${rounds.length}, fixtures ${pairs.size} (expected ${teams.length * (teams.length - 1)})`);

const slots = buildSlots(new Date("2026-12-09T12:00:00Z"), ["Samstag", "Mittwoch"], ["20:00", "18:30"], 4);
console.log("slots", slots.map((s) => s.toISOString()));

const byId = new Map(teams.map((t) => [t._id, t]));
console.log("odds strong vs weak", calculateOdds(teams.at(-1), teams[0], 2.8), "strengths", teams.at(-1).strength, teams[0].strength);

const matches = rounds.flatMap((round, i) => round.map(([home, away]) => {
  const m = { home, away, kickoff: new Date(2027, 0, i + 1), homeScore: 0, awayScore: 0, events: [] };
  for (let minute = 1; minute <= 93; minute += 1) {
    for (const e of simulateMinute(minute, byId.get(home), byId.get(away), 2.8)) {
      m.events.push(e);
      if (e.type === "goal") {m[e.side === "home" ? "homeScore" : "awayScore"] += 1;}
    }
  }
  return m;
}));
const goals = matches.reduce((s, m) => s + m.homeScore + m.awayScore, 0);
const homeWins = matches.filter((m) => m.homeScore > m.awayScore).length;
console.log(`avg goals ${(goals / matches.length).toFixed(2)}, home wins ${(homeWins / matches.length * 100).toFixed(0)}%`);
const table = buildTable(teams, matches);
console.log(table.slice(0, 3).map((r) => `${r.rank}. ${r.name} (${r.strength ?? byId.get(r.id).strength}) ${r.points}P ${r.goalsFor}:${r.goalsAgainst} ${r.form.join("")}`));
console.log(table.slice(-2).map((r) => `${r.rank}. ${r.name} (${byId.get(r.id).strength}) ${r.points}P`));

console.log("top scorers", topScorers(matches, 5).map((x) => `${x.player} (${byId.get(x.team).short}) ${x.goals}`));
console.log("squad", teams[0].name, teams[0].players.map((p) => `${p.number} ${p.name} ${p.position} ${p.rating}`).join(" | "));

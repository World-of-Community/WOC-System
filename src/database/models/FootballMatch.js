import { defineModel, Types } from "../defineModel.js";

export default defineModel("FootballMatch", {
  league: { type: String, default: null },
  season: { type: Number, required: true, index: true },
  matchday: { type: Number, required: true },
  home: { type: Types.ObjectId, ref: "FootballTeam", required: true },
  away: { type: Types.ObjectId, ref: "FootballTeam", required: true },
  kickoff: { type: Date, required: true, index: true },
  status: { type: String, enum: ["scheduled", "live", "finished"], default: "scheduled", index: true },
  minute: { type: Number, default: 0 },
  stoppage: { type: Number, default: 0 },
  homeScore: { type: Number, default: 0 },
  awayScore: { type: Number, default: 0 },
  events: {
    type: [{
      _id: false,
      minute: Number,
      type: { type: String, enum: ["goal", "yellow", "red"] },
      side: { type: String, enum: ["home", "away"] },
      player: String,
    }],
    default: [],
  },
  odds: {
    home: { type: Number, default: 0 },
    draw: { type: Number, default: 0 },
    away: { type: Number, default: 0 },
  },
  finishedAt: { type: Date, default: null },
}, {
  collection: "football_matches",
  indexes: [[{ season: 1, matchday: 1 }], [{ league: 1, season: 1, matchday: 1 }]],
});

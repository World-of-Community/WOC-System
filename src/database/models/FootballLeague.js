import { defineModel } from "../defineModel.js";

// One document per league: its own season, schedule, Discord channels and the messages the bot keeps editing.
export default defineModel("FootballLeague", {
  _id: { type: String },
  name: { type: String, required: true, trim: true },
  emoji: { type: String, default: "🏆" },
  order: { type: Number, default: 0 },
  active: { type: Boolean, default: true },
  season: { type: Number, default: 0 },
  liveChannel: { type: String, default: null },
  tableChannel: { type: String, default: null },
  pingRole: { type: String, default: null },
  matchdayWeekdays: { type: [String], default: ["Samstag"] },
  kickoffTimes: { type: [String], default: ["20:00"] },
  doubleRound: { type: Boolean, default: true },
  tableChannelId: { type: String, default: null },
  tableMessageId: { type: String, default: null },
  liveMessages: { type: Map, of: String, default: {} },
  announced: { type: [Number], default: [] },
}, { collection: "football_leagues", timestamps: true });

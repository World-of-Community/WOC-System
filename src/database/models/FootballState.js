import { defineModel } from "../defineModel.js";

// Legacy single-league state ("main"). Only read once to migrate into FootballLeague "pro".
export default defineModel("FootballState", {
  _id: { type: String, default: "main" },
  season: { type: Number, default: 0 },
  tableChannelId: { type: String, default: null },
  tableMessageId: { type: String, default: null },
  liveMessages: { type: Map, of: String, default: {} },
  announced: { type: [Number], default: [] },
}, { collection: "football_state" });

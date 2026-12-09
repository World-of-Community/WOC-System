import { defineModel } from "../defineModel.js";

// One document ("main") with the running season and the Discord messages the bot keeps editing.
export default defineModel("FootballState", {
  _id: { type: String, default: "main" },
  season: { type: Number, default: 0 },
  tableChannelId: { type: String, default: null },
  tableMessageId: { type: String, default: null },
  liveMessages: { type: Map, of: String, default: {} },
  announced: { type: [Number], default: [] },
}, { collection: "football_state" });

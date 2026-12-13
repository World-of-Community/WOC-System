import { defineModel, Types } from "../defineModel.js";

// A transfer rumour: the community votes how likely the move is (0–100 %).
// With autoRoll the bot rolls against the average when voting ends, otherwise the team decides in the dashboard.
export default defineModel("FootballTransfer", {
  league: { type: String, required: true, index: true },
  player: {
    _id: false,
    name: { type: String, required: true },
    position: { type: String, default: "MF" },
    number: { type: Number, default: 0 },
    rating: { type: Number, default: 70 },
  },
  from: { type: Types.ObjectId, ref: "FootballTeam", required: true },
  to: { type: Types.ObjectId, ref: "FootballTeam", required: true },
  note: { type: String, default: "" },
  status: { type: String, enum: ["voting", "closed", "done", "failed", "cancelled"], default: "voting", index: true },
  votes: { type: Map, of: Number, default: {} },
  autoRoll: { type: Boolean, default: true },
  closesAt: { type: Date, required: true, index: true },
  closedAt: { type: Date, default: null },
  chance: { type: Number, default: null },
  roll: { type: Number, default: null },
  reason: { type: String, default: "" },
  channelId: { type: String, default: null },
  messageId: { type: String, default: null },
  createdBy: { type: String, default: null },
  createdAt: { type: Date, default: Date.now },
}, { collection: "football_transfers" });

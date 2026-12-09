import { defineModel, Types } from "../defineModel.js";

export default defineModel("FootballBet", {
  matchId: { type: Types.ObjectId, ref: "FootballMatch", required: true, index: true },
  userId: { type: String, required: true, index: true },
  pick: { type: String, enum: ["home", "draw", "away"], required: true },
  stake: { type: Number, required: true },
  odds: { type: Number, required: true },
  status: { type: String, enum: ["open", "won", "lost"], default: "open" },
  payout: { type: Number, default: 0 },
  createdAt: { type: Date, default: Date.now },
}, {
  collection: "football_bets",
  indexes: [[{ matchId: 1, userId: 1 }, { unique: true }]],
});

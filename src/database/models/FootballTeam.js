import { defineModel } from "../defineModel.js";

export default defineModel("FootballTeam", {
  league: { type: String, default: null, index: true },
  name: { type: String, required: true, trim: true },
  short: { type: String, required: true, trim: true, uppercase: true },
  nickname: { type: String, default: "" },
  emoji: { type: String, default: "⚽" },
  color: { type: String, default: "#ff7b00" },
  stadium: { type: String, default: "" },
  founded: { type: Number, default: null },
  description: { type: String, default: "" },
  strength: { type: Number, default: 70, min: 1, max: 100 },
  players: {
    type: [{
      _id: false,
      name: { type: String, required: true },
      position: { type: String, enum: ["TW", "AB", "MF", "ST"], default: "MF" },
      number: { type: Number, default: 0 },
      rating: { type: Number, default: 70, min: 1, max: 100 },
    }],
    default: [],
  },
  active: { type: Boolean, default: true },
}, {
  collection: "football_teams",
  timestamps: true,
  indexes: [[{ name: 1 }, { unique: true }]],
});

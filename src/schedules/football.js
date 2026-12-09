import { tick } from "#systems/football.js";

export default {
  name: "football",
  interval: 15_000,
  runOnReady: true,

  async execute(client) {
    await tick(client);
  },
};

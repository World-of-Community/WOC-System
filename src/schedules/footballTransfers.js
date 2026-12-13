import { closeDueTransfers } from "#systems/footballTransfers.js";

export default {
  name: "footballTransfers",
  interval: 60_000,
  runOnReady: true,

  async execute(client) {
    await closeDueTransfers(client);
  },
};

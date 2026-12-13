import { MessageFlags } from "discord.js";
import { UserError } from "#core/errors.js";
import FootballTeam from "#models/FootballTeam.js";
import { VOTE_PREFIX, transferEmbed, vote, voteButtons } from "#systems/footballTransfers.js";

// customId: fbtransfer_<transferId>_<percent>
export default {
  id: VOTE_PREFIX,
  prefix: true,
  async run(client, interaction) {
    const [transferId, raw] = interaction.customId.slice(VOTE_PREFIX.length).split("_");
    let transfer;
    try {
      transfer = await vote(transferId, interaction.user.id, Number(raw));
    } catch (error) {
      if (!(error instanceof UserError)) {throw error;}
      await interaction.reply({ content: error.message, flags: MessageFlags.Ephemeral });
      return;
    }
    const [from, to] = await Promise.all([FootballTeam.findById(transfer.from).lean(), FootballTeam.findById(transfer.to).lean()]);
    await interaction.update({ embeds: [transferEmbed(transfer, from, to)], components: [voteButtons(transfer)] });
    await interaction.followUp({ content: `> \`🗳️\` » Deine Einschätzung: **${raw} %**. Du kannst sie bis zum Ende ändern.`, flags: MessageFlags.Ephemeral });
  },
};

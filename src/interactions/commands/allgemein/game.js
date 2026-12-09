import { MessageFlags } from "discord.js";
import { settings } from "#core/settings.js";

const GAMES = [
  ["KnockbackFFA", "gameRoles.knockbackFfa"],
  ["RageMode", "gameRoles.rageMode"],
  ["Jump n Run", "gameRoles.jumpNRun"],
  ["Roblox", "gameRoles.roblox"],
  ["Rocket League", "gameRoles.rocketLeague"],
  ["Grand Theft Auto V", "gameRoles.gta5"],
  ["Minecraft", "gameRoles.minecraft"],
  ["FIFA", "gameRoles.fifa"],
  ["League of Legends", "gameRoles.lol"],
  ["Valorant", "gameRoles.valorant"],
  ["Fortnite", "gameRoles.fortnite"],
];

export default {
  name: "game",
  description: "» Finde deinen Spielpartner mit einer bestimmten Rolle. 🎮",
  type: 1,
  // getter: read at registration so dashboard changes apply, games without a role are left out
  get options() {
    return [
      {
        type: 3,
        name: "rolle",
        description: "Wähle die Rolle aus, die du suchst",
        required: true,
        choices: GAMES
          .map(([name, key]) => ({ name, value: settings.get(key) }))
          .filter((choice) => typeof choice.value === "string" && choice.value.length > 0),
      },
    ];
  },

  async run(client, interaction) {
    const rolleId = interaction.options.getString("rolle");
    const rolle = interaction.guild.roles.cache.get(rolleId);

    if (!rolle) {
      return interaction.reply({ content: "> `❌` » Rolle nicht gefunden!", flags: MessageFlags.Ephemeral });
    }

    await interaction.reply({
      content: `${rolle}\n\n**${interaction.user.displayName}** sucht einen Spielpartner` });
  },
};

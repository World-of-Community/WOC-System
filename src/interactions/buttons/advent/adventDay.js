//import { MessageFlags } from "discord.js";
//import Advent from "#models/Advent.js";
//import { settings } from "#core/settings.js";
//
//const rewards = {
//  6: { type: "role", value: settings.get("achievementRoles.advent2025") }, // Adventskalender 2025
//  24: { type: "role", value: settings.get("achievementRoles.christmas2025") }, // Weihnachten 2025
//};
//
//export default {
//  id: "advent_",
//  prefix: true,
//  async run(client, interaction) {
//    const currentDay = new Date().getDate();
//    const [, day] = interaction.customId.split("_");
//    const dayNumber = parseInt(day);
//
//    let userData = await Advent.findOne({ userId: interaction.user.id });
//    if (!userData) {
//      userData = await Advent.create({ userId: interaction.user.id, openedDays: [] });
//    }
//
//    if (userData.openedDays.includes(dayNumber)) {
//      return interaction.reply({ content: `> \`❗\` » Du hast diesen Tag (${dayNumber}. Dezember) bereits geöffnet!`, flags: MessageFlags.Ephemeral });
//    }
//
//    if (dayNumber > currentDay) {
//      return interaction.reply({ content: "> `❌` » Du kannst zukünftige Tage nicht öffnen!", flags: MessageFlags.Ephemeral });
//    }
//
//    userData.openedDays.push(dayNumber);
//    await userData.save();
//
//    let rewardMessage;
//
//    const reward = rewards[dayNumber];
//
//    switch (reward?.type) {
//      case "role": {
//        const role = interaction.guild.roles.cache.find(r => r.id === reward.value);
//        if (role) {
//          await interaction.member.roles.add(role);
//          rewardMessage = "> `🎄` **Frohe Weihnachten!** `🎁`\n\n" +
//                                    `> \`🎉\` » Du hast die Rolle **${role}** erhalten!`;
//        } else {
//          rewardMessage = "> `❗` » Rolle wurde nicht gefunden. Bitte melde dich im Support.";
//        }
//        break;
//      }
//
//      case "custom":
//        rewardMessage = reward.value || "> `🎁` » Keine spezifische Belohnung verfügbar.";
//        break;
//
//      default:
//        rewardMessage = `> \`❗\` » Du hast den **${dayNumber}. Dezember** bereits geöffnet.`;
//    }
//
//    return interaction.reply({ content: rewardMessage, flags: MessageFlags.Ephemeral });
//  },
//};

//


import { MessageFlags } from "discord.js";
import Advent from "#models/Advent.js";
import { settings } from "#core/settings.js";

const rewards = {
  6: {
    type: "role",
    value: settings.get("achievementRoles.advent2025"),
  },
  24: {
    type: "role",
    value: settings.get("achievementRoles.christmas2025"),
  },
};

export default {
  id: "advent_",
  prefix: true,

  async run(client, interaction) {
    try {
      const [, day] = interaction.customId.split("_");
      const dayNumber = Number(day);

      const now = new Date();
      const currentDay = now.getDate();
      const currentMonth = now.getMonth();

      // Türchennummer überprüfen
      if (
        !Number.isInteger(dayNumber) ||
        dayNumber < 1 ||
        dayNumber > 24
      ) {
        return interaction.reply({
          content: "> `❌` » Dieses Türchen existiert nicht!",
          flags: MessageFlags.Ephemeral,
        });
      }

      // Nur im Dezember verwendbar
      if (currentMonth !== 11) {
        return interaction.reply({
          content: "> `❌` » Der Adventskalender ist momentan nicht verfügbar!",
          flags: MessageFlags.Ephemeral,
        });
      }

      // Zukünftige Tage verhindern
      if (dayNumber > currentDay) {
        return interaction.reply({
          content: "> `❌` » Du kannst zukünftige Türchen nicht öffnen!",
          flags: MessageFlags.Ephemeral,
        });
      }

      // Benutzerdaten laden oder erstellen
      let userData = await Advent.findOne({
        userId: interaction.user.id,
      });

      if (!userData) {
        userData = await Advent.create({
          userId: interaction.user.id,
          openedDays: [],
        });
      }

      // Bereits geöffnet?
      if (userData.openedDays.includes(dayNumber)) {
        return interaction.reply({
          content:
            `> \`❗\` » Du hast das Türchen vom ${dayNumber}. Dezember bereits geöffnet!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      let rewardMessage;

      const reward = rewards[dayNumber];

      // Belohnung verarbeiten
      switch (reward?.type) {
        case "role": {
          if (!reward.value) {
            return interaction.reply({
              content:
                "> `❗` » Die Belohnung ist momentan nicht konfiguriert. Bitte melde dich im Support.",
              flags: MessageFlags.Ephemeral,
            });
          }

          const role = interaction.guild?.roles.cache.get(
            String(reward.value)
          );

          if (!role) {
            return interaction.reply({
              content:
                "> `❗` » Die Belohnungsrolle wurde nicht gefunden. Bitte melde dich im Support.",
              flags: MessageFlags.Ephemeral,
            });
          }

          if (interaction.member.roles.cache.has(role.id)) {
            rewardMessage =
              "> `🎄` **Frohe Weihnachten!** `🎁`\n\n" +
              `> \`ℹ️\` » Du besitzt die Rolle **${role.name}** bereits!`;
          } else {
            await interaction.member.roles.add(
              role,
              "Adventskalender-Belohnung"
            );

            rewardMessage =
              "> `🎄` **Frohe Weihnachten!** `🎁`\n\n" +
              `> \`🎉\` » Du hast die Rolle **${role.name}** erhalten!`;
          }

          break;
        }

        case "custom": {
          rewardMessage =
            reward.value ||
            "> `🎁` » Du hast deine Adventskalender-Belohnung erhalten!";

          break;
        }

        default: {
          rewardMessage =
            `> \`🎄\` » Du hast das ${dayNumber}. Türchen erfolgreich geöffnet!`;
        }
      }

      // Erst nach erfolgreicher Belohnungsverarbeitung speichern
      userData.openedDays.push(dayNumber);
      await userData.save();

      return interaction.reply({
        content: rewardMessage,
        flags: MessageFlags.Ephemeral,
      });

    } catch (error) {
      console.error("[ADVENT] Fehler beim Öffnen eines Türchens:", error);

      if (!interaction.replied && !interaction.deferred) {
        return interaction.reply({
          content:
            "> `❌` » Beim Öffnen des Türchens ist ein Fehler aufgetreten. Bitte versuche es erneut oder melde dich im Support.",
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  },
};
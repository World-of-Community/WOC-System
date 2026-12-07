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
  1: { type: "coins", value: 100 },
  2: { type: "coins", value: 200 },
  3: { type: "coins", value: 300 },
  4: { type: "coins", value: 400 },
  5: { type: "coins", value: 500 },

  6: {
    type: "role",
    value: settings.get("achievementRoles.advent2025"),
  },

  7: { type: "coins", value: 700 },
  8: { type: "coins", value: 800 },
  9: { type: "coins", value: 900 },
  10: { type: "coins", value: 1000 },
  11: { type: "coins", value: 1100 },
  12: { type: "coins", value: 1200 },
  13: { type: "coins", value: 1300 },
  14: { type: "coins", value: 1400 },
  15: { type: "coins", value: 1500 },
  16: { type: "coins", value: 1600 },
  17: { type: "coins", value: 1700 },
  18: { type: "coins", value: 1800 },
  19: { type: "coins", value: 1900 },
  20: { type: "coins", value: 2000 },
  21: { type: "coins", value: 2100 },
  22: { type: "coins", value: 2200 },
  23: { type: "coins", value: 2300 },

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
      const currentYear = now.getFullYear();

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

      if (now.getMonth() !== 11) {
        return interaction.reply({
          content:
            "> `❌` » Der Adventskalender ist momentan nicht verfügbar!",
          flags: MessageFlags.Ephemeral,
        });
      }

      if (dayNumber > currentDay) {
        return interaction.reply({
          content:
            "> `❌` » Du kannst zukünftige Türchen nicht öffnen!",
          flags: MessageFlags.Ephemeral,
        });
      }

      let userData = await Advent.findOne({
        userId: interaction.user.id,
      });

      if (!userData) {
        userData = await Advent.create({
          userId: interaction.user.id,
          year: currentYear,
          openedDays: [],
        });
      }

      // Jahreswechsel berücksichtigen
      if (userData.year !== currentYear) {
        userData.year = currentYear;
        userData.openedDays = [];
      }

      if (userData.openedDays.includes(dayNumber)) {
        return interaction.reply({
          content:
            `> \`❗\` » Du hast das Türchen vom **${dayNumber}. Dezember** bereits geöffnet!`,
          flags: MessageFlags.Ephemeral,
        });
      }

      const reward = rewards[dayNumber];

      if (!reward) {
        return interaction.reply({
          content:
            "> `❌` » Für dieses Türchen ist keine Belohnung hinterlegt!",
          flags: MessageFlags.Ephemeral,
        });
      }

      let rewardMessage = "";

      switch (reward.type) {
        case "coins": {
          // Coins-Auszahlung muss hier an dein Server-Coins-Modell
          // angeschlossen werden.
          return interaction.reply({
            content:
              `> \`🎁\` **${dayNumber}. Dezember**\n\n` +
              `> \`💰\` » Belohnung: **${reward.value} Server-Coins**\n\n` +
              "> `⚠️` » Die Coins-Auszahlung ist noch nicht mit deinem Coins-System verbunden.",
            flags: MessageFlags.Ephemeral,
          });
        }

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
              `> \`ℹ️\` » Du besitzt die Rolle **${role.name}** bereits!`;
          } else {
            await interaction.member.roles.add(
              role,
              "Adventskalender-Belohnung"
            );

            rewardMessage =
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
          return interaction.reply({
            content:
              "> `❌` » Der Belohnungstyp ist ungültig!",
            flags: MessageFlags.Ephemeral,
          });
        }
      }

      userData.openedDays.push(dayNumber);
      await userData.save();

      return interaction.reply({
        content:
          `> \`🎄\` **Adventskalender – ${dayNumber}. Dezember**\n\n` +
          rewardMessage,
        flags: MessageFlags.Ephemeral,
      });

    } catch (error) {
      console.error(
        "[ADVENT] Fehler beim Öffnen eines Türchens:",
        error
      );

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
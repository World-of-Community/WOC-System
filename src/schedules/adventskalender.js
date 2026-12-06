//import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, time, TimestampStyles } from "discord.js";
//import serverdb from "#models/Guild.js";
//import logger from "#core/logger.js";
//import { GUILD_ID } from "#config";
//import { settings } from "#core/settings.js";
//
//const MAX_DAY = 24;
//
//const BUTTON_LABELS = {
//  1: "1🎁", 2: "2🌨️", 3: "3🎄", 4: "4⛄", 5: "5⭐", 6: "6❄️", 7: "7✨", 8: "8🎄", 9: "9☃️", 10: "10🎁",
//  11: "11⭐", 12: "12❄️", 13: "13🌨️", 14: "14🎄", 15: "15⭐", 16: "16✨", 17: "17❄️", 18: "18🎄", 19: "19🧸",
//  20: "20🦌", 21: "21✨", 22: "22🎉", 23: "23🎁", 24: "24🎅",
//};
//
//function buildRows(currentDay, isDecember) {
//  const rows = [];
//  let row = new ActionRowBuilder();
//
//  for (let day = 1; day <= MAX_DAY; day++) {
//    row.addComponents(
//      new ButtonBuilder()
//        .setCustomId(`advent_${day}`)
//        .setLabel(BUTTON_LABELS[day] ?? String(day))
//        .setStyle(ButtonStyle.Primary)
//        .setDisabled(day > currentDay || !isDecember),
//    );
//    if (row.components.length === 5) {
//      rows.push(row);
//      row = new ActionRowBuilder();
//    }
//  }
//  if (row.components.length > 0) {rows.push(row);}
//  return rows;
//}
//
//export default [
//  {
//    name: "adventskalenderUpdate",
//    cron: "0 0 * * *",
//
//    async execute(client) {
//      const server = await serverdb.findOne({ guildID: GUILD_ID });
//      if (!server?.adventskalender?.channelId || !server.adventskalender.messageId) {return;}
//
//      const now = new Date();
//      const channel = await client.channels.fetch(server.adventskalender.channelId);
//      const message = await channel.messages.fetch(server.adventskalender.messageId);
//
//      const embed = EmbedBuilder.from(message.embeds[0])
//        .setDescription(`» Klicke auf einen Tag, um deine Belohnung zu erhalten!\n\nHeute ist der **${time(now, TimestampStyles.LongDate)}**.`);
//
//      await message.edit({ embeds: [embed], components: buildRows(now.getDate(), now.getMonth() === 11) });
//      logger.info(`Advent calendar updated for day ${now.getDate()}`);
//    },
//  },
//  {
//    name: "adventskalenderReminder",
//    cron: "0 0 * * *",
//
//    async execute(client) {
//      const now = new Date();
//      if (now.getMonth() !== 11 || now.getDate() > 24) {return;}
//
//      const channel = await client.channels.fetch(settings.get("channels.advent")).catch(() => null);
//      if (!channel?.isTextBased()) {
//        logger.error("Advent calendar channel not found");
//        return;
//      }
//
//      const reminder = await channel.send({
//        content: `🎉 **Ein neues Türchen kann geöffnet werden!** Heute ist der **${time(now, TimestampStyles.LongDate)}**.`,
//      });
//      setTimeout(() => reminder.delete().catch(() => {}), 3 * 60 * 1000);
//    },
//  },
//];

//


import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  time,
  TimestampStyles,
} from "discord.js";

import serverdb from "#models/Guild.js";
import logger from "#core/logger.js";
import { GUILD_ID } from "#config";
import { settings } from "#core/settings.js";

const MAX_DAY = 24;
const REMINDER_DELETE_TIME = 3 * 60 * 1000;

const BUTTON_LABELS = {
  1: "1🎁",
  2: "2🌨️",
  3: "3🎄",
  4: "4⛄",
  5: "5⭐",
  6: "6❄️",
  7: "7✨",
  8: "8🎄",
  9: "9☃️",
  10: "10🎁",
  11: "11⭐",
  12: "12❄️",
  13: "13🌨️",
  14: "14🎄",
  15: "15⭐",
  16: "16✨",
  17: "17❄️",
  18: "18🎄",
  19: "19🧸",
  20: "20🦌",
  21: "21✨",
  22: "22🎉",
  23: "23🎁",
  24: "24🎅",
};

// Buttons erstellen
function buildRows(currentDay, isDecember) {
  const rows = [];
  let row = new ActionRowBuilder();

  for (let day = 1; day <= MAX_DAY; day++) {
    row.addComponents(
      new ButtonBuilder()
        .setCustomId(`advent_${day}`)
        .setLabel(BUTTON_LABELS[day] ?? String(day))
        .setStyle(ButtonStyle.Primary)
        .setDisabled(!isDecember || day > currentDay)
    );

    if (row.components.length === 5) {
      rows.push(row);
      row = new ActionRowBuilder();
    }
  }

  if (row.components.length > 0) {
    rows.push(row);
  }

  return rows;
}

// Embed aktualisieren
function buildDescription(now) {
  const isDecember = now.getMonth() === 11;

  return [
    "» Klicke auf einen Tag, um deine Belohnung zu erhalten! 🎁",
    "",
    `Heute ist der **${time(now, TimestampStyles.LongDate)}**.`,
    "",
    isDecember
      ? "🎄 **Frohe Adventszeit! Viel Spaß beim Öffnen!**"
      : "🎅 **Der Adventskalender ist momentan geschlossen.**",
  ].join("\n");
}

export default [
  // ==========================================
  // ADVENTSKALENDER AUTOMATISCH AKTUALISIEREN
  // ==========================================
  {
    name: "adventskalenderUpdate",
    cron: "0 0 * * *",

    async execute(client) {
      try {
        const server = await serverdb.findOne({
          guildID: GUILD_ID,
        });

        if (
          !server?.adventskalender?.channelId ||
          !server?.adventskalender?.messageId
        ) {
          return;
        }

        const now = new Date();

        const channel = await client.channels
          .fetch(server.adventskalender.channelId)
          .catch(() => null);

        if (!channel?.isTextBased() || !channel.messages) {
          logger.error("[ADVENT] Kalender-Kanal nicht gefunden.");
          return;
        }

        const message = await channel.messages
          .fetch(server.adventskalender.messageId)
          .catch(() => null);

        if (!message) {
          logger.error("[ADVENT] Kalender-Nachricht nicht gefunden.");
          return;
        }

        const embed = message.embeds[0]
          ? EmbedBuilder.from(message.embeds[0])
          : new EmbedBuilder()
              .setTitle("🎄 Adventskalender")
              .setColor("Green");

        embed.setDescription(buildDescription(now));

        await message.edit({
          embeds: [embed],
          components: buildRows(
            now.getDate(),
            now.getMonth() === 11
          ),
        });

        logger.info(
          `[ADVENT] Kalender aktualisiert: ${now.toLocaleDateString("de-DE")}`
        );

      } catch (error) {
        logger.error("[ADVENT] Fehler beim Aktualisieren:", error);
      }
    },
  },

  // ==========================================
  // TÄGLICHE ADVENTSKALENDER ERINNERUNG
  // ==========================================
  {
    name: "adventskalenderReminder",
    cron: "0 0 * * *",

    async execute(client) {
      try {
        const now = new Date();

        // Nur vom 1. bis 24. Dezember
        if (
          now.getMonth() !== 11 ||
          now.getDate() > 24 ||
          now.getDate() < 1
        ) {
          return;
        }

        const channelId = settings.get("channels.advent");

        if (!channelId) {
          logger.error("[ADVENT] Kein Erinnerungskanal konfiguriert.");
          return;
        }

        const channel = await client.channels
          .fetch(channelId)
          .catch(() => null);

        if (!channel?.isTextBased() || !channel.send) {
          logger.error("[ADVENT] Erinnerungskanal nicht gefunden.");
          return;
        }

        const reminder = await channel.send({
          content:
            `🎉 **Ein neues Türchen kann geöffnet werden!**\n\n` +
            `🎄 Heute ist der **${time(now, TimestampStyles.LongDate)}**.\n` +
            "🎁 Schau vorbei und sichere dir deine tägliche Belohnung!",
        });

        logger.info(
          `[ADVENT] Erinnerung für den ${now.getDate()}. Dezember gesendet.`
        );

        setTimeout(() => {
          reminder.delete().catch(() => {});
        }, REMINDER_DELETE_TIME);

      } catch (error) {
        logger.error("[ADVENT] Fehler bei der Erinnerung:", error);
      }
    },
  },
];


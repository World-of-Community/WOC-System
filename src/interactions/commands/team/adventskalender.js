//import { ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder, time, TimestampStyles, MessageFlags } from "discord.js";
//import serverdb from "#models/Guild.js";
//import logger from "#core/logger.js";
//import { env } from "#config";
//
//// Anpassbare Buttons
//const buttonConfig = {
//  1: { label: "1🎁", style: ButtonStyle.Primary },
//  2: { label: "2🌨️", style: ButtonStyle.Primary },
//  3: { label: "3🎄", style: ButtonStyle.Primary },
//  4: { label: "4⛄", style: ButtonStyle.Primary },
//  5: { label: "5⭐", style: ButtonStyle.Primary },
//  6: { label: "6❄️", style: ButtonStyle.Primary },
//  7: { label: "7✨", style: ButtonStyle.Primary },
//  8: { label: "8🎄", style: ButtonStyle.Primary },
//  9: { label: "9☃️", style: ButtonStyle.Primary },
//  10: { label: "10🎁", style: ButtonStyle.Primary },
//  11: { label: "11⭐", style: ButtonStyle.Primary },
//  12: { label: "12❄️", style: ButtonStyle.Primary },
//  13: { label: "13🌨️", style: ButtonStyle.Primary },
//  14: { label: "14🎄", style: ButtonStyle.Primary },
//  15: { label: "15⭐", style: ButtonStyle.Primary },
//  16: { label: "16✨", style: ButtonStyle.Primary },
//  17: { label: "17❄️", style: ButtonStyle.Primary },
//  18: { label: "18🎄", style: ButtonStyle.Primary },
//  19: { label: "19🧸", style: ButtonStyle.Primary },
//  20: { label: "20🦌", style: ButtonStyle.Primary },
//  21: { label: "21✨", style: ButtonStyle.Primary },
//  22: { label: "22🎉", style: ButtonStyle.Primary },
//  23: { label: "23🎁", style: ButtonStyle.Primary },
//  24: { label: "24🎅", style: ButtonStyle.Primary },
//};
//
//export default {
//  name: "adventskalender",
//  description: "» Schickt den Adventskalender. 🎁",
//  type: 1,
//  default_member_permissions: "268435456",
//  options: [],
//
//  async run(client, interaction) {
//    const server = await serverdb.findOne({ guildID: env.discord.guildId });
//    if(!server) {return interaction.reply({ content: "> `❌` » Fehler: Server nicht gefunden", flags: MessageFlags.Ephemeral });}
//    const currentDate = new Date();
//    const currentDay = new Date().getDate();
//    const maxDay = 24;
//
//    // Buttons erstellen
//    const rows = [];
//    let currentRow = new ActionRowBuilder();
//
//    for (let i = 1; i <= maxDay; i++) {
//      const buttonData = buttonConfig[i] || {};
//      currentRow.addComponents(
//        new ButtonBuilder()
//          .setCustomId(`advent_${i}`)
//          .setLabel(buttonData.label || i.toString())
//          .setStyle(buttonData.style || ButtonStyle.Primary)
//          .setDisabled(i > currentDay), // Zukünftige Tage deaktivieren
//      );
//
//      if (currentRow.components.length === 5) {
//        rows.push(currentRow);
//        currentRow = new ActionRowBuilder();
//      }
//    }
//    if (currentRow.components.length > 0) {rows.push(currentRow);}
//
//    // Adventskalender Embed erstellen
//    const Adventskalender = new EmbedBuilder()
//      .setTitle("🎄 Adventskalender")
//      .setDescription(`» Klicke auf einen Tag, um deine Belohnung zu erhalten!\n\nHeute ist der **${time(currentDate, TimestampStyles.LongDate)}**.`)
//      .setColor("Green")
//      .setFooter({ text: `${interaction.guild.name} wünscht euch Frohe Weihnachten!` });
//
//    await interaction.reply({ content: "> `✅` » Der Adventskalender wurde erfolgreich gesendet.", flags: MessageFlags.Ephemeral });
//    const kalenderMessage = await interaction.channel.send({ embeds: [Adventskalender], components: rows });
//    logger.info(kalenderMessage.id);
//    server.adventskalender = {
//      messageId: kalenderMessage.id,
//      channelId: kalenderMessage.channelId,
//    };
//    await server.save();
//  },
//};

//


import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  time,
  TimestampStyles,
  MessageFlags,
} from "discord.js";

import serverdb from "#models/Guild.js";
import logger from "#core/logger.js";
import { env } from "#config";

const buttonConfig = {
  1: { label: "1🎁" },
  2: { label: "2🌨️" },
  3: { label: "3🎄" },
  4: { label: "4⛄" },
  5: { label: "5⭐" },
  6: { label: "6❄️" },
  7: { label: "7✨" },
  8: { label: "8🎄" },
  9: { label: "9☃️" },
  10: { label: "10🎁" },
  11: { label: "11⭐" },
  12: { label: "12❄️" },
  13: { label: "13🌨️" },
  14: { label: "14🎄" },
  15: { label: "15⭐" },
  16: { label: "16✨" },
  17: { label: "17❄️" },
  18: { label: "18🎄" },
  19: { label: "19🧸" },
  20: { label: "20🦌" },
  21: { label: "21✨" },
  22: { label: "22🎉" },
  23: { label: "23🎁" },
  24: { label: "24🎅" },
};

export default {
  name: "adventskalender",
  description: "» Schickt den Adventskalender. 🎁",
  type: 1,
  default_member_permissions: "268435456",
  options: [],

  async run(client, interaction) {
    try {
      const currentDate = new Date();

      // Nur im Dezember
      if (currentDate.getMonth() !== 11) {
        return interaction.reply({
          content:
            "> `❌` » Der Adventskalender kann nur im Dezember versendet werden!",
          flags: MessageFlags.Ephemeral,
        });
      }

      const server = await serverdb.findOne({
        guildID: env.discord.guildId,
      });

      if (!server) {
        return interaction.reply({
          content: "> `❌` » Fehler: Server nicht gefunden!",
          flags: MessageFlags.Ephemeral,
        });
      }

      const currentDay = currentDate.getDate();
      const maxDay = 24;

      // Buttons erstellen
      const rows = [];
      let currentRow = new ActionRowBuilder();

      for (let i = 1; i <= maxDay; i++) {
        const buttonData = buttonConfig[i] || {};

        currentRow.addComponents(
          new ButtonBuilder()
            .setCustomId(`advent_${i}`)
            .setLabel(buttonData.label || i.toString())
            .setStyle(buttonData.style || ButtonStyle.Primary)
            .setDisabled(i > currentDay)
        );

        if (currentRow.components.length === 5) {
          rows.push(currentRow);
          currentRow = new ActionRowBuilder();
        }
      }

      if (currentRow.components.length > 0) {
        rows.push(currentRow);
      }

      // Embed erstellen
      const adventEmbed = new EmbedBuilder()
        .setTitle("🎄 Adventskalender")
        .setDescription(
          [
            "» Klicke auf einen Tag, um deine Belohnung zu erhalten! 🎁",
            "",
            `Heute ist der **${time(currentDate, TimestampStyles.LongDate)}**.`,
            "",
            "🎅 **Frohe Adventszeit!**",
            "✨ Viel Spaß beim Öffnen der Türchen!",
          ].join("\n")
        )
        .setColor("Green")
        .setFooter({
          text: `${interaction.guild.name} wünscht euch Frohe Weihnachten!`,
        })
        .setTimestamp();

      // Kalender veröffentlichen
      const kalenderMessage = await interaction.channel.send({
        embeds: [adventEmbed],
        components: rows,
      });

      // Daten speichern
      server.adventskalender = {
        messageId: kalenderMessage.id,
        channelId: kalenderMessage.channelId,
        year: currentDate.getFullYear(),
      };

      await server.save();

      logger.info(
        `[ADVENT] Adventskalender ${currentDate.getFullYear()} wurde gesendet: ${kalenderMessage.id}`
      );

      return interaction.reply({
        content: "> `✅` » Der Adventskalender wurde erfolgreich gesendet.",
        flags: MessageFlags.Ephemeral,
      });

    } catch (error) {
      logger.error("[ADVENT] Fehler beim Versenden:", error);

      if (!interaction.replied && !interaction.deferred) {
        return interaction.reply({
          content:
            "> `❌` » Beim Versenden des Adventskalenders ist ein Fehler aufgetreten!",
          flags: MessageFlags.Ephemeral,
        });
      }
    }
  },
};
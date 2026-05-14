require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const {
  AuditLogEvent,
  ActivityType,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  Partials,
  PermissionFlagsBits,
  SlashCommandBuilder
} = require("discord.js");
const {
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus
} = require("@discordjs/voice");

const packageInfo = require("../package.json");

const BOT_VERSION = packageInfo.version || "1.0.0";
const BOT_CREDIT = "Created by VakoranV";
const BOT_ACTIVITY = `Moderasyon | v${BOT_VERSION} | ${BOT_CREDIT}`;

const config = {
  token: process.env.DISCORD_TOKEN,
  voiceChannelId: process.env.VOICE_CHANNEL_ID,
  adminLogChannelId: process.env.ADMIN_LOG_CHANNEL_ID,
  guildId: process.env.GUILD_ID || null,
  moderatorIds: parseCsv(process.env.MODERATOR_IDS),
  antiNukeWindowMs: Number(process.env.ANTI_NUKE_WINDOW_MS || 60_000),
  antiNukeBanLimit: Number(process.env.ANTI_NUKE_BAN_LIMIT || 5),
  antiNukeKickLimit: Number(process.env.ANTI_NUKE_KICK_LIMIT || 5),
  antiNukeDeleteLimit: Number(process.env.ANTI_NUKE_DELETE_LIMIT || 4),
  spamWindowMs: Number(process.env.SPAM_WINDOW_MS || 60_000),
  spamMessageLimit: Number(process.env.SPAM_MESSAGE_LIMIT || 10),
  spamTimeoutMinutes: Number(process.env.SPAM_TIMEOUT_MINUTES || 15)
};

if (!config.token) {
  console.error("DISCORD_TOKEN .env içinde yok.");
  process.exit(1);
}

if (!config.voiceChannelId || !config.adminLogChannelId || config.moderatorIds.length === 0) {
  console.error("VOICE_CHANNEL_ID, ADMIN_LOG_CHANNEL_ID ve MODERATOR_IDS .env içinde dolu olmalı.");
  process.exit(1);
}

const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
    GatewayIntentBits.MessageContent
  ],
  partials: [Partials.Channel, Partials.GuildMember, Partials.Message, Partials.User]
});

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "database.json");
const db = loadDatabase();
const actionBuckets = new Map();
const spamBuckets = new Map();
let voiceReconnectTimer = null;

const commands = [
  new SlashCommandBuilder()
    .setName("yardim")
    .setDescription("Moderasyon menüsünü gösterir."),

  new SlashCommandBuilder()
    .setName("help")
    .setDescription("Moderasyon menüsünü gösterir."),

  new SlashCommandBuilder()
    .setName("ban")
    .setDescription("Bir üyeyi sunucudan banlar.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Banlanacak üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Ban sebebi").setRequired(false)
    )
    .addIntegerOption((option) =>
      option
        .setName("mesaj_sil_gun")
        .setDescription("Kaç günlük mesajı silinsin? 0-7")
        .setMinValue(0)
        .setMaxValue(7)
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("unban")
    .setDescription("Bir kullanıcının banını kaldırır.")
    .addStringOption((option) =>
      option.setName("kullanici_id").setDescription("Discord kullanıcı ID").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Unban sebebi").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("kick")
    .setDescription("Bir üyeyi sunucudan atar.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Atılacak üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Kick sebebi").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("timeout")
    .setDescription("Bir üyeye süreli timeout verir.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Timeout alacak üye").setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("dakika")
        .setDescription("Timeout süresi dakika")
        .setMinValue(1)
        .setMaxValue(40_320)
        .setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Timeout sebebi").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("timeout-kaldir")
    .setDescription("Bir üyenin timeoutunu kaldırır.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Timeoutu kaldırılacak üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Sebep").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("uyar")
    .setDescription("Bir üyeye uyarı ekler.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Uyarılacak üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Uyarı sebebi").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("uyarilar")
    .setDescription("Bir üyenin uyarılarını gösterir.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Uyarıları gösterilecek üye").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("uyari-sil")
    .setDescription("Bir üyeden uyarı siler.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Uyarısı silinecek üye").setRequired(true)
    )
    .addIntegerOption((option) =>
      option
        .setName("numara")
        .setDescription("Silinecek uyarı numarası")
        .setMinValue(1)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("temizle")
    .setDescription("Kanaldan toplu mesaj siler.")
    .addIntegerOption((option) =>
      option
        .setName("sayi")
        .setDescription("Silinecek mesaj sayısı")
        .setMinValue(1)
        .setMaxValue(100)
        .setRequired(true)
    )
    .addUserOption((option) =>
      option.setName("uye").setDescription("Sadece bu üyenin mesajları silinsin").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("kilitle")
    .setDescription("Bulunduğun kanalı @everyone için mesaj yazmaya kapatır.")
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Kilit sebebi").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("kilit-ac")
    .setDescription("Bulunduğun kanalın yazma kilidini kaldırır.")
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Açma sebebi").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("slowmode")
    .setDescription("Kanala yavaş mod ayarlar.")
    .addIntegerOption((option) =>
      option
        .setName("saniye")
        .setDescription("0-21600 arası saniye")
        .setMinValue(0)
        .setMaxValue(21_600)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("nick")
    .setDescription("Bir üyenin sunucu içi adını değiştirir.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Adı değiştirilecek üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("isim").setDescription("Yeni isim").setMaxLength(32).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("rol-ver")
    .setDescription("Bir üyeye rol verir.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Rol verilecek üye").setRequired(true)
    )
    .addRoleOption((option) =>
      option.setName("rol").setDescription("Verilecek rol").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("rol-al")
    .setDescription("Bir üyeden rol alır.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Rol alınacak üye").setRequired(true)
    )
    .addRoleOption((option) =>
      option.setName("rol").setDescription("Alınacak rol").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("ses-at")
    .setDescription("Bir üyeyi bulunduğu ses kanalından çıkarır.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Sesten atılacak üye").setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("sebep").setDescription("Sebep").setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("ses-tasi")
    .setDescription("Bir üyeyi başka ses kanalına taşır.")
    .addUserOption((option) =>
      option.setName("uye").setDescription("Taşınacak üye").setRequired(true)
    )
    .addChannelOption((option) =>
      option
        .setName("kanal")
        .setDescription("Hedef ses kanalı")
        .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("duyuru")
    .setDescription("Bulunduğun kanala embed duyuru gönderir.")
    .addStringOption((option) =>
      option.setName("baslik").setDescription("Duyuru başlığı").setMaxLength(256).setRequired(true)
    )
    .addStringOption((option) =>
      option.setName("metin").setDescription("Duyuru metni").setMaxLength(4000).setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("bot-durum")
    .setDescription("Botun koruma, ses ve kayıt durumunu gösterir."),

  new SlashCommandBuilder()
    .setName("kurulum")
    .setDescription("VDS kurulum ve çalıştırma yardımını gösterir."),

  new SlashCommandBuilder()
    .setName("ses-yenile")
    .setDescription("Botun sabit ses kanalına yeniden bağlanmasını sağlar.")
].map((command) => command.toJSON());

client.once(Events.ClientReady, async () => {
  console.log(`${client.user.tag} aktif.`);
  client.user.setPresence({
    status: "online",
    activities: [{ name: BOT_ACTIVITY, type: ActivityType.Watching }]
  });
  await registerCommands();
  await ensureVoiceConnection();
  setInterval(ensureVoiceConnection, 30_000).unref();
  await logToAdmin(null, "Bot aktif", `${client.user.tag} çalışıyor ve koruma sistemi açık.`);
});

client.on("interactionCreate", async (interaction) => {
  if (!interaction.isChatInputCommand()) return;

  if (!isAuthorized(interaction.user.id)) {
    await interaction.reply({
      content: "Bu botu kullanma yetkin yok.",
      ephemeral: true
    });
    await logModeration("Yetkisiz komut denemesi", interaction, {
      hedef: interaction.user,
      detay: `/${interaction.commandName}`
    });
    return;
  }

  try {
    await handleCommand(interaction);
  } catch (error) {
    console.error(error);
    await safeReply(interaction, `Komut çalışırken hata oluştu: ${error.message}`);
    await logModeration("Komut hatası", interaction, { detay: `${error.stack || error.message}` });
  }
});

client.on("messageCreate", async (message) => {
  if (!message.guild || message.author.bot) return;
  await watchSpam(message);
});

client.on("guildBanAdd", async (ban) => {
  const executor = await findAuditExecutor(ban.guild, AuditLogEvent.MemberBanAdd, ban.user.id);
  if (executor) {
    await watchDangerAction(ban.guild, executor, "ban", config.antiNukeBanLimit, `Banlanan: ${ban.user.tag}`);
  }
});

client.on("guildMemberRemove", async (member) => {
  const executor = await findAuditExecutor(member.guild, AuditLogEvent.MemberKick, member.user.id);
  if (executor) {
    await watchDangerAction(member.guild, executor, "kick", config.antiNukeKickLimit, `Atılan: ${member.user.tag}`);
  }
});

client.on("channelDelete", async (channel) => {
  const executor = await findAuditExecutor(channel.guild, AuditLogEvent.ChannelDelete, channel.id);
  if (executor) {
    await watchDangerAction(channel.guild, executor, "channel-delete", config.antiNukeDeleteLimit, `Kanal: ${channel.name}`);
  }
});

client.on("roleDelete", async (role) => {
  const executor = await findAuditExecutor(role.guild, AuditLogEvent.RoleDelete, role.id);
  if (executor) {
    await watchDangerAction(role.guild, executor, "role-delete", config.antiNukeDeleteLimit, `Rol: ${role.name}`);
  }
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error);
});

client.login(config.token);

async function handleCommand(interaction) {
  switch (interaction.commandName) {
    case "yardim":
    case "help":
      return handleHelp(interaction);
    case "ban":
      return handleBan(interaction);
    case "unban":
      return handleUnban(interaction);
    case "kick":
      return handleKick(interaction);
    case "timeout":
      return handleTimeout(interaction);
    case "timeout-kaldir":
      return handleTimeoutClear(interaction);
    case "uyar":
      return handleWarn(interaction);
    case "uyarilar":
      return handleWarnings(interaction);
    case "uyari-sil":
      return handleWarningDelete(interaction);
    case "temizle":
      return handlePurge(interaction);
    case "kilitle":
      return handleLock(interaction, true);
    case "kilit-ac":
      return handleLock(interaction, false);
    case "slowmode":
      return handleSlowmode(interaction);
    case "nick":
      return handleNick(interaction);
    case "rol-ver":
      return handleRole(interaction, "add");
    case "rol-al":
      return handleRole(interaction, "remove");
    case "ses-at":
      return handleVoiceDisconnect(interaction);
    case "ses-tasi":
      return handleVoiceMove(interaction);
    case "duyuru":
      return handleAnnouncement(interaction);
    case "bot-durum":
      return handleStatus(interaction);
    case "kurulum":
      return handleSetupHelp(interaction);
    case "ses-yenile":
      return handleVoiceRefresh(interaction);
    default:
      return safeReply(interaction, "Bilinmeyen komut.");
  }
}

async function handleHelp(interaction) {
  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle("CREEP Moderasyon Menüsü")
    .setDescription("Bu komutları sadece izin verilen Discord kullanıcı ID'leri çalıştırabilir.")
    .addFields(
      {
        name: "Ceza",
        value: "`/ban`, `/unban`, `/kick`, `/timeout`, `/timeout-kaldir`, `/uyar`, `/uyarilar`, `/uyari-sil`"
      },
      {
        name: "Kanal",
        value: "`/temizle`, `/kilitle`, `/kilit-ac`, `/slowmode`, `/duyuru`"
      },
      {
        name: "Üye / Rol / Ses",
        value: "`/nick`, `/rol-ver`, `/rol-al`, `/ses-at`, `/ses-tasi`"
      },
      {
        name: "Bot",
        value: "`/bot-durum`, `/ses-yenile`, `/kurulum`, `/help`"
      }
    )
    .setFooter({ text: `v${BOT_VERSION} | ${BOT_CREDIT}` })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleSetupHelp(interaction) {
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("VDS Kurulum Yardımı")
    .setDescription("Botu VDS'te 7/24 açık tutmak için PM2 ile çalıştır.")
    .addFields(
      {
        name: "1. Kurulum",
        value: "`git clone https://github.com/VakoranV/creep-manager.git`\n`cd creep-manager`\n`npm install`"
      },
      {
        name: "2. .env",
        value: "`cp .env.example .env`\n`nano .env`\nToken, ses kanalı, log kanalı ve yetkili ID'leri doldur."
      },
      {
        name: "3. Başlatma",
        value: "`npm run doctor`\n`npm run pm2:start`\n`npm run pm2:save`"
      },
      {
        name: "Log",
        value: "`npm run pm2:logs`"
      }
    )
    .setFooter({ text: "Detaylı rehber: INSTALL_VDS.md" })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleBan(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.BanMembers, "Üyeleri banlama");
  const user = interaction.options.getUser("uye", true);
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
  const deleteMessageSeconds = (interaction.options.getInteger("mesaj_sil_gun") || 0) * 24 * 60 * 60;

  if (user.id === interaction.user.id) throw new Error("Kendini banlayamazsın.");
  if (isProtectedUser(user.id)) throw new Error("Korunan moderatör hesabına bu işlem yapılamaz.");

  await interaction.guild.members.ban(user.id, {
    deleteMessageSeconds,
    reason: reasonWithMod(reason, interaction.user)
  });

  await safeReply(interaction, `${user.tag} banlandı.`);
  await logModeration("Ban", interaction, { hedef: user, detay: reason });
}

async function handleUnban(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.BanMembers, "Ban kaldırma");
  const userId = interaction.options.getString("kullanici_id", true);
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";

  await interaction.guild.bans.remove(userId, reasonWithMod(reason, interaction.user));
  await safeReply(interaction, `${userId} banı kaldırıldı.`);
  await logModeration("Unban", interaction, { detay: `${userId} - ${reason}` });
}

async function handleKick(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.KickMembers, "Üyeleri atma");
  const member = await getMemberOption(interaction, "uye");
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";

  if (member.id === interaction.user.id) throw new Error("Kendini atamazsın.");
  if (isProtectedUser(member.id)) throw new Error("Korunan moderatör hesabına bu işlem yapılamaz.");
  assertManageable(interaction.guild, member, "Bu üyeyi atmak için bot rolü daha yukarıda olmalı.");

  await member.kick(reasonWithMod(reason, interaction.user));
  await safeReply(interaction, `${member.user.tag} sunucudan atıldı.`);
  await logModeration("Kick", interaction, { hedef: member.user, detay: reason });
}

async function handleTimeout(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ModerateMembers, "Üyeleri timeoutlama");
  const member = await getMemberOption(interaction, "uye");
  const minutes = interaction.options.getInteger("dakika", true);
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";

  if (member.id === interaction.user.id) throw new Error("Kendine timeout veremezsin.");
  if (isProtectedUser(member.id)) throw new Error("Korunan moderatör hesabına bu işlem yapılamaz.");
  assertManageable(interaction.guild, member, "Bu üyeye timeout vermek için bot rolü daha yukarıda olmalı.");

  await member.timeout(minutes * 60_000, reasonWithMod(reason, interaction.user));
  await safeReply(interaction, `${member.user.tag} ${minutes} dakika timeout aldı.`);
  await logModeration("Timeout", interaction, { hedef: member.user, detay: `${minutes} dakika - ${reason}` });
}

async function handleTimeoutClear(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ModerateMembers, "Timeout kaldırma");
  const member = await getMemberOption(interaction, "uye");
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";

  assertManageable(interaction.guild, member, "Bu üyenin timeoutunu kaldırmak için bot rolü daha yukarıda olmalı.");
  await member.timeout(null, reasonWithMod(reason, interaction.user));
  await safeReply(interaction, `${member.user.tag} timeoutu kaldırıldı.`);
  await logModeration("Timeout kaldırıldı", interaction, { hedef: member.user, detay: reason });
}

async function handleWarn(interaction) {
  const member = await getMemberOption(interaction, "uye");
  const reason = interaction.options.getString("sebep", true);
  const guildDb = getGuildDb(interaction.guild.id);
  const warnings = guildDb.warnings[member.id] || [];

  warnings.push({
    reason,
    moderatorId: interaction.user.id,
    at: new Date().toISOString()
  });
  guildDb.warnings[member.id] = warnings;
  saveDatabase();

  await safeReply(interaction, `${member.user.tag} uyarıldı. Toplam uyarı: ${warnings.length}`);
  await logModeration("Uyarı", interaction, { hedef: member.user, detay: reason });
}

async function handleWarnings(interaction) {
  const member = await getMemberOption(interaction, "uye");
  const warnings = getGuildDb(interaction.guild.id).warnings[member.id] || [];

  if (warnings.length === 0) {
    await interaction.reply({ content: `${member.user.tag} için uyarı yok.`, ephemeral: true });
    return;
  }

  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle(`${member.user.tag} uyarıları`)
    .setDescription(
      warnings
        .map((warning, index) => {
          const date = new Date(warning.at).toLocaleString("tr-TR");
          return `**${index + 1}.** ${warning.reason}\nMod: <@${warning.moderatorId}> - ${date}`;
        })
        .join("\n\n")
        .slice(0, 4000)
    );

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleWarningDelete(interaction) {
  const member = await getMemberOption(interaction, "uye");
  const warningIndex = interaction.options.getInteger("numara", true) - 1;
  const guildDb = getGuildDb(interaction.guild.id);
  const warnings = guildDb.warnings[member.id] || [];

  if (!warnings[warningIndex]) throw new Error("Bu numarada bir uyarı yok.");

  const [removed] = warnings.splice(warningIndex, 1);
  guildDb.warnings[member.id] = warnings;
  saveDatabase();

  await safeReply(interaction, `${member.user.tag} için ${warningIndex + 1}. uyarı silindi.`);
  await logModeration("Uyarı silindi", interaction, { hedef: member.user, detay: removed.reason });
}

async function handlePurge(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ManageMessages, "Mesaj yönetme");
  const amount = interaction.options.getInteger("sayi", true);
  const user = interaction.options.getUser("uye");

  if (!interaction.channel || !interaction.channel.isTextBased()) {
    throw new Error("Bu komut sadece yazı kanallarında kullanılabilir.");
  }

  await interaction.deferReply({ ephemeral: true });
  const messages = await interaction.channel.messages.fetch({ limit: 100 });
  const filtered = user
    ? messages.filter((message) => message.author.id === user.id).first(amount)
    : messages.first(amount);

  if (filtered.length === 0) {
    await interaction.editReply("Silinecek mesaj bulunamadı.");
    return;
  }

  const deleted = await interaction.channel.bulkDelete(filtered, true);
  await interaction.editReply(`${deleted.size} mesaj silindi.`);
  await logModeration("Mesaj temizleme", interaction, {
    hedef: user,
    detay: `${deleted.size} mesaj`
  });
}

async function handleLock(interaction, locked) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ManageChannels, "Kanal yönetme");
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";
  const everyone = interaction.guild.roles.everyone;

  await interaction.channel.permissionOverwrites.edit(
    everyone,
    { SendMessages: locked ? false : null },
    { reason: reasonWithMod(reason, interaction.user) }
  );

  await safeReply(interaction, locked ? "Kanal kilitlendi." : "Kanal kilidi açıldı.");
  await logModeration(locked ? "Kanal kilitlendi" : "Kanal kilidi açıldı", interaction, {
    detay: `${interaction.channel} - ${reason}`
  });
}

async function handleSlowmode(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ManageChannels, "Kanal yönetme");
  const seconds = interaction.options.getInteger("saniye", true);

  await interaction.channel.setRateLimitPerUser(seconds, reasonWithMod("Slowmode değiştirildi", interaction.user));
  await safeReply(interaction, seconds === 0 ? "Slowmode kapatıldı." : `Slowmode ${seconds} saniye yapıldı.`);
  await logModeration("Slowmode", interaction, { detay: `${interaction.channel} - ${seconds} saniye` });
}

async function handleNick(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ManageNicknames, "İsim yönetme");
  const member = await getMemberOption(interaction, "uye");
  const nickname = interaction.options.getString("isim", true);

  assertManageable(interaction.guild, member, "Bu üyenin adını değiştirmek için bot rolü daha yukarıda olmalı.");
  await member.setNickname(nickname, reasonWithMod("Nick değiştirildi", interaction.user));
  await safeReply(interaction, `${member.user.tag} adı değiştirildi.`);
  await logModeration("Nick değiştirildi", interaction, { hedef: member.user, detay: nickname });
}

async function handleRole(interaction, action) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.ManageRoles, "Rol yönetme");
  const member = await getMemberOption(interaction, "uye");
  const role = interaction.options.getRole("rol", true);

  if (role.managed) throw new Error("Bot/entegrasyon rolleri yönetilemez.");
  if (role.position >= interaction.guild.members.me.roles.highest.position) {
    throw new Error("Bu rolü yönetmek için bot rolü daha yukarıda olmalı.");
  }
  assertManageable(interaction.guild, member, "Bu üyeyi yönetmek için bot rolü daha yukarıda olmalı.");

  if (action === "add") {
    await member.roles.add(role, reasonWithMod("Rol verildi", interaction.user));
    await safeReply(interaction, `${member.user.tag} üyesine ${role.name} rolü verildi.`);
    await logModeration("Rol verildi", interaction, { hedef: member.user, detay: role.name });
    return;
  }

  await member.roles.remove(role, reasonWithMod("Rol alındı", interaction.user));
  await safeReply(interaction, `${member.user.tag} üyesinden ${role.name} rolü alındı.`);
  await logModeration("Rol alındı", interaction, { hedef: member.user, detay: role.name });
}

async function handleVoiceDisconnect(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.MoveMembers, "Ses üyelerini taşıma");
  const member = await getMemberOption(interaction, "uye");
  const reason = interaction.options.getString("sebep") || "Sebep belirtilmedi";

  if (!member.voice.channel) throw new Error("Bu üye ses kanalında değil.");

  await member.voice.disconnect(reasonWithMod(reason, interaction.user));
  await safeReply(interaction, `${member.user.tag} ses kanalından çıkarıldı.`);
  await logModeration("Sesten atıldı", interaction, { hedef: member.user, detay: reason });
}

async function handleVoiceMove(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.MoveMembers, "Ses üyelerini taşıma");
  const member = await getMemberOption(interaction, "uye");
  const channel = interaction.options.getChannel("kanal", true);

  if (!member.voice.channel) throw new Error("Bu üye ses kanalında değil.");

  await member.voice.setChannel(channel, reasonWithMod("Ses kanalı taşıma", interaction.user));
  await safeReply(interaction, `${member.user.tag} ${channel.name} kanalına taşındı.`);
  await logModeration("Seste taşındı", interaction, { hedef: member.user, detay: channel.name });
}

async function handleAnnouncement(interaction) {
  assertBotPermission(interaction.guild, PermissionFlagsBits.SendMessages, "Mesaj gönderme");
  const title = interaction.options.getString("baslik", true);
  const body = interaction.options.getString("metin", true);
  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle(title)
    .setDescription(body)
    .setFooter({ text: `Duyuru: ${interaction.user.tag}` })
    .setTimestamp();

  await interaction.channel.send({ embeds: [embed] });
  await interaction.reply({ content: "Duyuru gönderildi.", ephemeral: true });
  await logModeration("Duyuru", interaction, { detay: `${interaction.channel} - ${title}` });
}

async function handleStatus(interaction) {
  const voiceConnection = getVoiceConnection(interaction.guild.id);
  const warningsCount = Object.values(getGuildDb(interaction.guild.id).warnings).reduce(
    (total, warnings) => total + warnings.length,
    0
  );

  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle("Bot Durumu")
    .addFields(
      { name: "Ses", value: voiceConnection ? "Bağlı" : "Bağlı değil", inline: true },
      { name: "Log kanalı", value: `<#${config.adminLogChannelId}>`, inline: true },
      { name: "Yetkili sayısı", value: `${config.moderatorIds.length}`, inline: true },
      { name: "Toplam uyarı", value: `${warningsCount}`, inline: true },
      { name: "Surum", value: `v${BOT_VERSION}`, inline: true },
      { name: "Creator", value: BOT_CREDIT, inline: true },
      {
        name: "Anti-nuke",
        value: `${config.antiNukeWindowMs / 1000} sn içinde ${config.antiNukeBanLimit} ban / ${config.antiNukeKickLimit} kick`,
        inline: false
      },
      {
        name: "Anti-spam",
        value: `${config.spamWindowMs / 1000} sn içinde ${config.spamMessageLimit} mesaj -> ${config.spamTimeoutMinutes} dk timeout`,
        inline: false
      }
    )
    .setFooter({ text: BOT_ACTIVITY })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleVoiceRefresh(interaction) {
  const connection = getVoiceConnection(interaction.guild.id);
  if (connection) connection.destroy();
  await ensureVoiceConnection();
  await safeReply(interaction, "Ses bağlantısı yenilendi.");
  await logModeration("Ses yenileme", interaction, { detay: `<#${config.voiceChannelId}>` });
}

async function registerCommands() {
  if (config.guildId) {
    const guild = await client.guilds.fetch(config.guildId);
    await guild.commands.set(commands);
    console.log(`Slash komutlar ${guild.name} sunucusuna kaydedildi.`);
    return;
  }

  for (const guild of client.guilds.cache.values()) {
    await guild.commands.set(commands);
    console.log(`Slash komutlar ${guild.name} sunucusuna kaydedildi.`);
  }
}

async function ensureVoiceConnection() {
  if (voiceReconnectTimer) return;

  try {
    const channel = await client.channels.fetch(config.voiceChannelId);
    if (!channel || ![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(channel.type)) {
      throw new Error("VOICE_CHANNEL_ID bir ses kanalı değil.");
    }

    const existing = getVoiceConnection(channel.guild.id);
    if (existing && existing.state.status !== VoiceConnectionStatus.Destroyed) return;

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      try {
        await Promise.race([
          entersState(connection, VoiceConnectionStatus.Signalling, 5_000),
          entersState(connection, VoiceConnectionStatus.Connecting, 5_000)
        ]);
      } catch {
        connection.destroy();
        scheduleVoiceReconnect();
      }
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    console.log(`Ses kanalına bağlandı: ${channel.name}`);
  } catch (error) {
    console.error("Ses bağlantısı kurulamadı:", error.message);
    scheduleVoiceReconnect();
  }
}

function scheduleVoiceReconnect() {
  if (voiceReconnectTimer) return;
  voiceReconnectTimer = setTimeout(async () => {
    voiceReconnectTimer = null;
    await ensureVoiceConnection();
  }, 10_000);
  voiceReconnectTimer.unref();
}

async function watchSpam(message) {
  const key = `${message.guild.id}:${message.author.id}`;
  const now = Date.now();
  const bucket = (spamBuckets.get(key) || []).filter((time) => now - time < config.spamWindowMs);
  bucket.push(now);
  spamBuckets.set(key, bucket);

  if (bucket.length < config.spamMessageLimit) return;

  spamBuckets.set(key, []);
  const member = await message.guild.members.fetch(message.author.id).catch(() => null);
  if (!member || isProtectedUser(member.id)) {
    await sendLog(message.guild, {
      title: "Spam algılandı ama işlem yapılmadı",
      description: `${message.author.tag} korunan/yönetilemeyen kullanıcı olabilir.`,
      color: 0xffc857,
      fields: [{ name: "Kanal", value: `${message.channel}`, inline: true }]
    });
    return;
  }

  try {
    assertManageable(message.guild, member, "Spam yapan üyeye timeout verilemedi.");
    await member.timeout(
      config.spamTimeoutMinutes * 60_000,
      `Anti-spam: ${config.spamWindowMs / 1000} sn içinde ${config.spamMessageLimit} mesaj`
    );
    await sendLog(message.guild, {
      title: "Anti-spam timeout",
      description: `${message.author.tag} spam sebebiyle ${config.spamTimeoutMinutes} dakika timeout aldı.`,
      color: 0xff5c5c,
      fields: [{ name: "Kanal", value: `${message.channel}`, inline: true }]
    });
  } catch (error) {
    await sendLog(message.guild, {
      title: "Anti-spam işlem hatası",
      description: `${message.author.tag}: ${error.message}`,
      color: 0xff5c5c
    });
  }
}

async function watchDangerAction(guild, executor, type, limit, detail) {
  if (executor.bot || executor.id === client.user.id) return;

  const key = `${guild.id}:${executor.id}:${type}`;
  const now = Date.now();
  const bucket = (actionBuckets.get(key) || []).filter((time) => now - time < config.antiNukeWindowMs);
  bucket.push(now);
  actionBuckets.set(key, bucket);

  await sendLog(guild, {
    title: "Riskli işlem algılandı",
    description: `${executor.tag} ${type} işlemi yaptı.`,
    color: 0xffc857,
    fields: [
      { name: "Detay", value: detail || "Yok", inline: false },
      { name: "Sayaç", value: `${bucket.length}/${limit}`, inline: true }
    ]
  });

  if (bucket.length < limit) return;

  actionBuckets.set(key, []);
  await punishDangerExecutor(guild, executor, `${config.antiNukeWindowMs / 1000} sn içinde ${bucket.length} ${type}`);
}

async function punishDangerExecutor(guild, executor, reason) {
  const member = await guild.members.fetch(executor.id).catch(() => null);
  const fullReason = `Anti-nuke: ${reason}`;

  if (!member) {
    await sendLog(guild, {
      title: "Anti-nuke tetiklendi",
      description: `${executor.tag} için üye verisi bulunamadı. Sebep: ${reason}`,
      color: 0xff5c5c
    });
    return;
  }

  try {
    if (guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) {
      const removableRoles = member.roles.cache.filter((role) => {
        return (
          role.id !== guild.id &&
          !role.managed &&
          role.position < guild.members.me.roles.highest.position
        );
      });

      if (removableRoles.size > 0) {
        await member.roles.remove(removableRoles, fullReason);
      }
    }

    if (guild.members.me.permissions.has(PermissionFlagsBits.BanMembers) && member.bannable) {
      await member.ban({ reason: fullReason });
      await sendLog(guild, {
        title: "Anti-nuke ban",
        description: `${executor.tag} otomatik banlandı.`,
        color: 0xff2f2f,
        fields: [{ name: "Sebep", value: reason, inline: false }]
      });
      return;
    }

    if (guild.members.me.permissions.has(PermissionFlagsBits.KickMembers) && member.kickable) {
      await member.kick(fullReason);
      await sendLog(guild, {
        title: "Anti-nuke kick",
        description: `${executor.tag} otomatik atıldı. Ban yetkisi/rol sırası yetmedi.`,
        color: 0xff5c5c,
        fields: [{ name: "Sebep", value: reason, inline: false }]
      });
      return;
    }

    await sendLog(guild, {
      title: "Anti-nuke yetki yetmedi",
      description: `${executor.tag} için işlem yapılamadı. Bot rolünü daha yukarı al.`,
      color: 0xff5c5c,
      fields: [{ name: "Sebep", value: reason, inline: false }]
    });
  } catch (error) {
    await sendLog(guild, {
      title: "Anti-nuke işlem hatası",
      description: `${executor.tag}: ${error.message}`,
      color: 0xff5c5c,
      fields: [{ name: "Sebep", value: reason, inline: false }]
    });
  }
}

async function findAuditExecutor(guild, type, targetId) {
  try {
    const logs = await guild.fetchAuditLogs({ type, limit: 5 });
    const entry = logs.entries.find((item) => {
      const sameTarget = item.target?.id ? item.target.id === targetId : true;
      return sameTarget && Date.now() - item.createdTimestamp < 10_000;
    });
    return entry?.executor || null;
  } catch (error) {
    await sendLog(guild, {
      title: "Audit log okunamadı",
      description: error.message,
      color: 0xff5c5c
    });
    return null;
  }
}

async function logModeration(title, interaction, options = {}) {
  await sendLog(interaction.guild, {
    title,
    description: options.detay || "Detay yok",
    color: 0xf5b301,
    fields: [
      { name: "Moderatör", value: `${interaction.user.tag} (${interaction.user.id})`, inline: false },
      options.hedef
        ? { name: "Hedef", value: `${options.hedef.tag || options.hedef} (${options.hedef.id || "ID yok"})`, inline: false }
        : null,
      interaction.channel
        ? { name: "Kanal", value: `${interaction.channel}`, inline: true }
        : null
    ].filter(Boolean)
  });
}

async function logToAdmin(guild, title, description) {
  if (guild) {
    await sendLog(guild, { title, description, color: 0x57f287 });
    return;
  }

  for (const cachedGuild of client.guilds.cache.values()) {
    await sendLog(cachedGuild, { title, description, color: 0x57f287 });
  }
}

async function sendLog(guild, payload) {
  if (!guild) return;

  const channel = await guild.channels.fetch(config.adminLogChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return;

  const embed = new EmbedBuilder()
    .setColor(payload.color || 0xf5b301)
    .setTitle(payload.title)
    .setDescription(String(payload.description || "Detay yok").slice(0, 4000))
    .setTimestamp();

  if (payload.fields?.length) {
    embed.addFields(
      payload.fields.map((field) => ({
        name: field.name,
        value: String(field.value || "Yok").slice(0, 1024),
        inline: Boolean(field.inline)
      }))
    );
  }

  await channel.send({ embeds: [embed] }).catch((error) => {
    console.error("Log gönderilemedi:", error.message);
  });
}

async function safeReply(interaction, content) {
  const payload = { content, ephemeral: true };
  if (interaction.deferred || interaction.replied) {
    await interaction.editReply(payload);
    return;
  }
  await interaction.reply(payload);
}

async function getMemberOption(interaction, optionName) {
  const user = interaction.options.getUser(optionName, true);
  const member = await interaction.guild.members.fetch(user.id).catch(() => null);
  if (!member) throw new Error("Üye sunucuda bulunamadı.");
  return member;
}

function assertBotPermission(guild, permission, label) {
  const me = guild.members.me;
  if (!me.permissions.has(permission)) {
    throw new Error(`Botta "${label}" yetkisi yok.`);
  }
}

function assertManageable(guild, member, message) {
  const me = guild.members.me;
  if (!me || member.id === guild.ownerId) {
    throw new Error(message);
  }
  if (member.roles.highest.position >= me.roles.highest.position) {
    throw new Error(message);
  }
}

function reasonWithMod(reason, user) {
  return `${reason} | Mod: ${user.tag} (${user.id})`;
}

function isAuthorized(userId) {
  return config.moderatorIds.includes(userId);
}

function isProtectedUser(userId) {
  return config.moderatorIds.includes(userId) || userId === client.user?.id;
}

function getGuildDb(guildId) {
  db.guilds[guildId] ||= { warnings: {} };
  db.guilds[guildId].warnings ||= {};
  return db.guilds[guildId];
}

function loadDatabase() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  if (!fs.existsSync(dbPath)) {
    return { guilds: {} };
  }

  try {
    return JSON.parse(fs.readFileSync(dbPath, "utf8"));
  } catch {
    return { guilds: {} };
  }
}

function saveDatabase() {
  if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2));
}

function parseCsv(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

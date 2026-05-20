require("dotenv").config();

const fs = require("node:fs");
const crypto = require("node:crypto");
const http = require("node:http");
const path = require("node:path");
const cheerio = require("cheerio");
const {
  ActionRowBuilder,
  AuditLogEvent,
  ActivityType,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  Client,
  EmbedBuilder,
  Events,
  GatewayIntentBits,
  ModalBuilder,
  Partials,
  PermissionFlagsBits,
  SlashCommandBuilder,
  TextInputBuilder,
  TextInputStyle
} = require("discord.js");
const {
  entersState,
  getVoiceConnection,
  joinVoiceChannel,
  VoiceConnectionStatus
} = require("@discordjs/voice");

const packageInfo = require("../package.json");

const BOT_VERSION = packageInfo.version || "1.0.0";
const BOT_PUBLIC_VERSION = "Version 2";
const BOT_CREDIT = "Created by VakoranV";
const BOT_ACTIVITY = `Moderasyon | ${BOT_PUBLIC_VERSION} | ${BOT_CREDIT}`;
const DEFAULT_ADMIN_LOG_CHANNEL_ID = "1504565309338812677";
const DEFAULT_TOURNAMENT_CHANNEL_ID = "1506265235701366804";
const DEFAULT_VALORANT_LINK_CHANNEL_ID = "1506370869335953549";
const DEFAULT_MODERATOR_IDS = [
  "382572937187819523",
  "1213669166922334228",
  "905510931709165639"
];
const RIOT_LINK_BUTTON_ID = "riot_oauth_start";
const RIOT_MANUAL_BUTTON_ID = "riot_manual_start";
const RIOT_MANUAL_MODAL_ID = "riot_manual_modal";
const RIOT_MANUAL_INPUT_ID = "riot_id";
const VALORANT_PUBLIC_COMMANDS = new Set(["riot-bagla", "riotbagla", "riot-rank", "riotrank", "riot-sil", "riotsil"]);
const VALORANT_TRANSIENT_STATUS = new Set([408, 425, 429, 500, 502, 503, 504]);
const VALORANT_TRANSIENT_CODES = new Set([
  "ECONNRESET",
  "ETIMEDOUT",
  "EAI_AGAIN",
  "ENOTFOUND",
  "ENETUNREACH",
  "EHOSTUNREACH",
  "UND_ERR_CONNECT_TIMEOUT",
  "UND_ERR_HEADERS_TIMEOUT",
  "AbortError"
]);
const DEFAULT_TOURNAMENT_SOURCES = [
  "https://btcturkgamefest.com/",
  "https://tr.egamersworld.com/events/region/tr",
  "https://tesfed.org.tr/",
  "https://istanbulan.gg/",
  "https://gameon.com.tr/espor/",
  "https://www.astellaespor.com.tr/"
];
const TOURNAMENT_KEYWORDS = [
  "turnuva",
  "tournament",
  "espor",
  "esports",
  "valorant",
  "cs2",
  "counter-strike",
  "pubg",
  "league of legends",
  "wild rift",
  "mobile legends",
  "efootball",
  "qualifier",
  "eleme",
  "kupa",
  "cup",
  "league"
];
const TURKEY_KEYWORDS = [
  "turkiye",
  "turkey",
  "turkish",
  "istanbul",
  "ankara",
  "izmir",
  "bursa",
  "antalya",
  "online",
  "cevrimici",
  "tuerkiye",
  "türkiye"
];
const JOIN_KEYWORDS = [
  "kayit",
  "kayıt",
  "basvuru",
  "başvuru",
  "katilim",
  "katılım",
  "katil",
  "katıl",
  "register",
  "registration",
  "sign up",
  "apply",
  "open qualifier",
  "acik eleme",
  "açık eleme",
  "free entry"
];
const VALORANT_RANKS = [
  "Unrated",
  "Iron 1",
  "Iron 2",
  "Iron 3",
  "Bronze 1",
  "Bronze 2",
  "Bronze 3",
  "Silver 1",
  "Silver 2",
  "Silver 3",
  "Gold 1",
  "Gold 2",
  "Gold 3",
  "Platinum 1",
  "Platinum 2",
  "Platinum 3",
  "Diamond 1",
  "Diamond 2",
  "Diamond 3",
  "Ascendant 1",
  "Ascendant 2",
  "Ascendant 3",
  "Immortal 1",
  "Immortal 2",
  "Immortal 3",
  "Radiant"
];
const VALORANT_RANK_ALIASES = {
  unrated: ["unrated", "unranked", "derecesiz"],
  iron: ["iron", "demir"],
  bronze: ["bronze", "bronz"],
  silver: ["silver", "gumus", "gümüş"],
  gold: ["gold", "altin", "altın"],
  platinum: ["platinum", "plat", "platin"],
  diamond: ["diamond", "elmas"],
  ascendant: ["ascendant", "yucelik", "yücelik"],
  immortal: ["immortal", "olumsuz", "ölümsüz"],
  radiant: ["radiant", "radyant"]
};
const VALORANT_RANK_FAMILIES = [
  { key: "radiant", label: "Radiant", aliases: ["radiant", "radyant"] },
  { key: "immortal", label: "Immortal", aliases: ["immortal", "olumsuz", "ölümsüz"] },
  { key: "ascendant", label: "Yücelik", aliases: ["ascendant", "yucelik", "yücelik"] },
  { key: "diamond", label: "Elmas", aliases: ["diamond", "elmas"] },
  { key: "platinum", label: "Platin", aliases: ["platinum", "plat", "platin"] },
  { key: "gold", label: "Altın", aliases: ["gold", "altin", "altın"] },
  { key: "silver", label: "Gümüş", aliases: ["silver", "gumus", "gümüş"] },
  { key: "bronze", label: "Bronz", aliases: ["bronze", "bronz"] },
  { key: "iron", label: "Demir", aliases: ["iron", "demir"] }
];

const config = {
  token: process.env.DISCORD_TOKEN,
  voiceChannelId: process.env.VOICE_CHANNEL_ID,
  adminLogChannelId: process.env.ADMIN_LOG_CHANNEL_ID || DEFAULT_ADMIN_LOG_CHANNEL_ID,
  guildId: process.env.GUILD_ID || null,
  moderatorIds: uniqueStrings([...DEFAULT_MODERATOR_IDS, ...parseCsv(process.env.MODERATOR_IDS)]),
  antiNukeWindowMs: Number(process.env.ANTI_NUKE_WINDOW_MS || 60_000),
  antiNukeBanLimit: Number(process.env.ANTI_NUKE_BAN_LIMIT || 5),
  antiNukeKickLimit: Number(process.env.ANTI_NUKE_KICK_LIMIT || 5),
  antiNukeDeleteLimit: Number(process.env.ANTI_NUKE_DELETE_LIMIT || 4),
  spamWindowMs: Number(process.env.SPAM_WINDOW_MS || 60_000),
  spamMessageLimit: Number(process.env.SPAM_MESSAGE_LIMIT || 10),
  spamTimeoutMinutes: Number(process.env.SPAM_TIMEOUT_MINUTES || 15),
  tournamentChannelId: process.env.TOURNAMENT_CHANNEL_ID || DEFAULT_TOURNAMENT_CHANNEL_ID,
  tournamentSources: parseList(process.env.TOURNAMENT_SOURCES, DEFAULT_TOURNAMENT_SOURCES),
  tournamentCheckIntervalMinutes: Number(process.env.TOURNAMENT_CHECK_INTERVAL_MINUTES || 360),
  tournamentMaxPostsPerScan: Number(process.env.TOURNAMENT_MAX_POSTS_PER_SCAN || 5),
  tournamentMaxLinksPerSource: Number(process.env.TOURNAMENT_MAX_LINKS_PER_SOURCE || 5),
  valorantLinkChannelId: process.env.VALORANT_LINK_CHANNEL_ID || DEFAULT_VALORANT_LINK_CHANNEL_ID,
  valorantRegion: (process.env.VALORANT_REGION || "eu").toLowerCase(),
  valorantPlatform: (process.env.VALORANT_PLATFORM || "pc").toLowerCase(),
  valorantCheckIntervalMinutes: Number(process.env.VALORANT_CHECK_INTERVAL_MINUTES || 30),
  valorantApiBaseUrl: process.env.VALORANT_API_BASE_URL || "https://api.henrikdev.xyz",
  valorantApiKey: process.env.HENRIK_API_KEY || process.env.VALORANT_API_KEY || "",
  valorantRoleIds: parseKeyValueMap(process.env.VALORANT_RANK_ROLE_IDS),
  valorantClearMissingRole: parseBoolean(process.env.VALORANT_CLEAR_RANK_ON_MISSING_ROLE, false),
  linkServerPort: Number(process.env.LINK_SERVER_PORT || 3000),
  riotClientId: process.env.RIOT_RSO_CLIENT_ID || "",
  riotClientSecret: process.env.RIOT_RSO_CLIENT_SECRET || "",
  riotRedirectUri: process.env.RIOT_RSO_REDIRECT_URI || "",
  riotScopes: process.env.RIOT_RSO_SCOPES || "openid offline_access",
  riotAccountRegion: (process.env.RIOT_ACCOUNT_REGION || "europe").toLowerCase()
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
let linkServer = null;
let lastVoiceErrorMessage = "";
let lastVoiceLogAt = 0;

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
    .setName("turnuva-ara")
    .setDescription("Turkiye'den katilabilecegimiz turnuvalari arar.")
    .addBooleanOption((option) =>
      option
        .setName("kanala_gonder")
        .setDescription("Bulunan yeni turnuvalar kanala atilsin mi?")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("site-analiz")
    .setDescription("Bir internet sitesini turnuva/katilim sinyalleri icin analiz eder.")
    .addStringOption((option) =>
      option.setName("url").setDescription("Analiz edilecek site linki").setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("riot-panel")
    .setDescription("Riot hesap baglama buton panelini kanala gonderir."),

  new SlashCommandBuilder()
    .setName("riotpanel")
    .setDescription("Riot hesap baglama buton panelini kanala gonderir."),

  new SlashCommandBuilder()
    .setName("riot-kurulum")
    .setDescription("Riot hesap baglama panelini kurar veya gunceller."),

  new SlashCommandBuilder()
    .setName("riot-bagla")
    .setDescription("Gecici olarak Riot ID ile Valorant rank rolunu baglar.")
    .addStringOption((option) =>
      option
        .setName("riot_id")
        .setDescription("Riot ID ornek: Oyuncu#TR1")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("riotbagla")
    .setDescription("Gecici olarak Riot ID ile Valorant rank rolunu baglar.")
    .addStringOption((option) =>
      option
        .setName("riot_id")
        .setDescription("Riot ID ornek: Oyuncu#TR1")
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("riot-rank")
    .setDescription("Bagli Valorant rank bilgisini gosterir.")
    .addUserOption((option) =>
      option
        .setName("kullanici")
        .setDescription("Yetkililer baska kullaniciyi sorgulayabilir.")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("riotrank")
    .setDescription("Bagli Valorant rank bilgisini gosterir.")
    .addUserOption((option) =>
      option
        .setName("kullanici")
        .setDescription("Yetkililer baska kullaniciyi sorgulayabilir.")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("riot-sil")
    .setDescription("Riot baglantini siler ve Valorant rank rolunu kaldirir."),

  new SlashCommandBuilder()
    .setName("riotsil")
    .setDescription("Riot baglantini siler ve Valorant rank rolunu kaldirir."),

  new SlashCommandBuilder()
    .setName("riot-guncelle")
    .setDescription("Bagli Riot hesaplarinin rank rollerini gunceller.")
    .addUserOption((option) =>
      option
        .setName("kullanici")
        .setDescription("Bos kalirsa tum bagli hesaplar guncellenir.")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("riotguncelle")
    .setDescription("Bagli Riot hesaplarinin rank rollerini gunceller.")
    .addUserOption((option) =>
      option
        .setName("kullanici")
        .setDescription("Bos kalirsa tum bagli hesaplar guncellenir.")
        .setRequired(false)
    ),

  new SlashCommandBuilder()
    .setName("riot-roller")
    .setDescription("Valorant rank rollerinin bot tarafindan nasil eslestigini gosterir."),

  new SlashCommandBuilder()
    .setName("riotroller")
    .setDescription("Valorant rank rollerinin bot tarafindan nasil eslestigini gosterir."),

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
  startLinkServer();
  scheduleTournamentWatcher();
  scheduleValorantRankWatcher();
  setInterval(ensureVoiceConnection, 30_000).unref();
  await logToAdmin(
    null,
    "Bot aktif",
    `${client.user.tag} çalışıyor.\nSürüm: ${BOT_PUBLIC_VERSION} (${BOT_VERSION})\nLog kanalı: ${config.adminLogChannelId}\nSes kanalı: ${config.voiceChannelId}`
  );
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isButton()) {
    try {
      if (interaction.customId === RIOT_LINK_BUTTON_ID) {
        await handleRiotLinkButton(interaction);
      } else if (interaction.customId === RIOT_MANUAL_BUTTON_ID) {
        await handleRiotManualButton(interaction);
      }
    } catch (error) {
      console.error(error);
      const payload = { content: `Riot baglanti hatasi: ${error.message}`, ephemeral: true };
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(payload);
      } else {
        await interaction.reply(payload);
      }
    }
    return;
  }

  if (interaction.isModalSubmit()) {
    try {
      if (interaction.customId === RIOT_MANUAL_MODAL_ID) {
        await handleRiotManualModal(interaction);
      }
    } catch (error) {
      console.error(error);
      const payload = { content: `Riot baglama hatasi: ${error.message}`, ephemeral: true };
      if (interaction.deferred || interaction.replied) {
        await interaction.editReply(payload);
      } else {
        await interaction.reply(payload);
      }
    }
    return;
  }

  if (!interaction.isChatInputCommand()) return;

  const isPublicValorantCommand = VALORANT_PUBLIC_COMMANDS.has(interaction.commandName);
  if (!isAuthorized(interaction.user.id) && !isPublicValorantCommand) {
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
  if (await handleTextFallbackCommand(message)) return;
  if (await handleDebugTextCommand(message)) return;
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
    case "turnuva-ara":
      return handleTournamentSearch(interaction);
    case "site-analiz":
      return handleSiteAnalyze(interaction);
    case "riot-panel":
    case "riotpanel":
    case "riot-kurulum":
      return handleRiotPanel(interaction);
    case "riot-bagla":
    case "riotbagla":
      return handleRiotLink(interaction);
    case "riot-rank":
    case "riotrank":
      return handleRiotRank(interaction);
    case "riot-sil":
    case "riotsil":
      return handleRiotUnlink(interaction);
    case "riot-guncelle":
    case "riotguncelle":
      return handleRiotSync(interaction);
    case "riot-roller":
    case "riotroller":
      return handleRiotRoles(interaction);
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
      },
      {
        name: "Turnuva",
        value: "`/turnuva-ara`, `/site-analiz`"
      },
      {
        name: "Valorant rank",
        value: "`/riot-panel`, `/riotpanel`, `/riot-kurulum`, `/riot-bagla`, `/riotbagla`, `/riot-rank`, `/riot-sil`, `/riot-guncelle`, `/riot-roller`"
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

async function handleTournamentSearch(interaction) {
  const shouldPost = interaction.options.getBoolean("kanala_gonder") ?? true;
  await interaction.deferReply({ ephemeral: true });

  const scan = await scanTournamentSources();
  let posted = 0;

  if (shouldPost) {
    posted = await postTournamentCandidates(scan.candidates, {
      source: `manual:${interaction.user.id}`,
      force: false
    });
  }

  const lines = [
    `Kaynak tarandi: ${scan.checkedUrls}`,
    `Aday turnuva: ${scan.candidates.length}`,
    `Kanala atilan yeni turnuva: ${posted}`,
    `Kanal: <#${config.tournamentChannelId}>`
  ];

  if (scan.errors.length > 0) {
    lines.push(`Hata alan kaynak: ${scan.errors.length}`);
  }

  const preview = scan.candidates
    .slice(0, 5)
    .map((candidate, index) => `${index + 1}. ${candidate.title} - ${candidate.url}`)
    .join("\n");

  await interaction.editReply({
    content: `${lines.join("\n")}${preview ? `\n\nIlk sonuclar:\n${preview.slice(0, 1500)}` : ""}`
  });
}

async function handleSiteAnalyze(interaction) {
  const url = interaction.options.getString("url", true);
  await interaction.deferReply({ ephemeral: true });

  const analysis = await analyzeWebsite(url, { collectLinks: true });
  const embed = buildSiteAnalysisEmbed(analysis);
  await interaction.editReply({ embeds: [embed] });
}

async function handleRiotPanel(interaction) {
  const result = await ensureValorantLinkPanel({ guild: interaction.guild });
  await interaction.reply({
    content: result?.created
      ? `<#${config.valorantLinkChannelId}> kanalina Riot baglama paneli gonderildi.`
      : `<#${config.valorantLinkChannelId}> kanalindaki mevcut Riot paneli guncellendi, yeni mesaj atilmadi.`,
    ephemeral: true
  });
}

async function handleRiotLink(interaction) {
  assertValorantChannel(interaction);
  const riotId = interaction.options.getString("riot_id", true);
  await interaction.deferReply({ ephemeral: true });
  const { record, roleResult } = await linkRiotIdToDiscord(interaction.guild, interaction.user, riotId, "manual-slash");

  await interaction.editReply({
    embeds: [buildValorantRankEmbed(interaction.user, record, roleResult)]
  });

  await logToAdmin(
    interaction.guild,
    "Riot hesabi manuel baglandi",
    `${interaction.user.tag} -> ${record.riotName}#${record.riotTag} | ${record.rank} | Rol: ${roleResult.role?.name || "bulunamadi"}`
  );
}

async function handleRiotRank(interaction) {
  assertValorantChannel(interaction, { allowModeratorAnywhere: true });
  const targetUser = interaction.options.getUser("kullanici") || interaction.user;

  if (targetUser.id !== interaction.user.id && !isAuthorized(interaction.user.id)) {
    throw new Error("Baska kullanicinin rank bilgisini sadece yetkililer gorebilir.");
  }

  await interaction.deferReply({ ephemeral: true });

  const record = getValorantDb().users[targetUser.id];
  if (!record) {
    await interaction.editReply(
      targetUser.id === interaction.user.id
        ? `Riot hesabin bagli degil. <#${config.valorantLinkChannelId}> kanalindaki Riot baglama butonuna bas.`
        : "Bu kullanicinin Riot hesabi bagli degil."
    );
    return;
  }

  const rankData = await fetchValorantRank(record.riotName, record.riotTag);
  const roleResult = await applyValorantRankRole(interaction.guild, targetUser.id, rankData);
  const updatedRecord = updateValorantRecord(targetUser.id, record, rankData, roleResult.role?.id || null);

  await interaction.editReply({ embeds: [buildValorantRankEmbed(targetUser, updatedRecord, roleResult)] });
}

async function handleRiotUnlink(interaction) {
  assertValorantChannel(interaction);
  await interaction.deferReply({ ephemeral: true });

  const valorantDb = getValorantDb();
  const record = valorantDb.users[interaction.user.id];

  if (!record) {
    await interaction.editReply("Zaten bagli Riot hesabin yok.");
    return;
  }

  await removeValorantRankRoles(interaction.guild, interaction.user.id);
  delete valorantDb.users[interaction.user.id];
  saveDatabase();

  await interaction.editReply("Riot baglantin silindi ve Valorant rank rolun kaldirildi.");
  await logToAdmin(interaction.guild, "Riot hesabi silindi", `${interaction.user.tag} Riot baglantisini sildi.`);
}

async function handleRiotSync(interaction) {
  await interaction.deferReply({ ephemeral: true });
  const targetUser = interaction.options.getUser("kullanici");
  const result = targetUser
      ? await syncOneValorantUser(interaction.guild, targetUser.id)
      : await syncValorantRanks(interaction.guild, { limit: 1000 });

  if (targetUser) {
    await interaction.editReply(
      result.ok
        ? `${targetUser.tag} guncellendi: ${result.rank || "rank yok"}`
        : `${targetUser.tag} guncellenemedi: ${result.error}`
    );
    return;
  }

  await interaction.editReply(
    `Valorant rank guncelleme bitti.\nBasarili: ${result.updated}\nHata: ${result.failed}\nAtlanan: ${result.skipped}`
  );
}

async function handleRiotRoles(interaction) {
  const mappings = await resolveValorantRankRoles(interaction.guild);
  const lines = VALORANT_RANK_FAMILIES.map((family) => {
    const role = mappings.get(family.key);
    return `${family.label}: ${role ? `<@&${role.id}>` : "rol bulunamadi"}`;
  });

  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle("Valorant Rank Rol Eslesmesi")
    .setDescription(lines.join("\n"))
    .setFooter({ text: "Rol bulunamazsa rol adini Demir, Bronz, Gumus, Altin, Platin, Elmas, Yucelik, Immortal, Radiant yap veya .env ile ID ver." })
    .setTimestamp();

  await interaction.reply({ embeds: [embed], ephemeral: true });
}

async function handleRiotManualButton(interaction) {
  assertValorantChannel(interaction);

  const modal = new ModalBuilder()
    .setCustomId(RIOT_MANUAL_MODAL_ID)
    .setTitle("Valorant Riot ID Bagla");
  const riotInput = new TextInputBuilder()
    .setCustomId(RIOT_MANUAL_INPUT_ID)
    .setLabel("Riot ID")
    .setPlaceholder("Oyuncu#TR1")
    .setStyle(TextInputStyle.Short)
    .setMinLength(3)
    .setMaxLength(45)
    .setRequired(true);

  modal.addComponents(new ActionRowBuilder().addComponents(riotInput));
  await interaction.showModal(modal);
}

async function handleRiotManualModal(interaction) {
  assertValorantChannel(interaction);
  const riotId = interaction.fields.getTextInputValue(RIOT_MANUAL_INPUT_ID);
  await interaction.deferReply({ ephemeral: true });

  const { record, roleResult } = await linkRiotIdToDiscord(interaction.guild, interaction.user, riotId, "manual-modal");

  await interaction.editReply({
    embeds: [buildValorantRankEmbed(interaction.user, record, roleResult)]
  });

  await logToAdmin(
    interaction.guild,
    "Riot hesabi panelden baglandi",
    `${interaction.user.tag} -> ${record.riotName}#${record.riotTag} | ${record.rank} | Rol: ${roleResult.role?.name || "bulunamadi"}`
  );
}

async function handleRiotLinkButton(interaction) {
  assertValorantChannel(interaction);

  if (!isRiotOauthConfigured()) {
    await interaction.reply({
      content: `Riot resmi giris keyleri henuz ayarli degil. Gecici olarak bu kanalda \`/riot-bagla riot_id:Oyuncu#TR1\` komudunu kullan.`,
      ephemeral: true
    });
    return;
  }

  const state = createRiotOAuthState(interaction.guild.id, interaction.user.id);
  const authUrl = buildRiotAuthorizeUrl(state);
  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("Riot Hesabini Bagla")
    .setDescription("Butona basinca Riot'un resmi giris sayfasi acilir. Girdikten sonra bot rank rolunu otomatik verir.")
    .addFields(
      { name: "Discord", value: `${interaction.user}`, inline: true },
      { name: "Kanal", value: `<#${config.valorantLinkChannelId}>`, inline: true }
    )
    .setFooter({ text: "Link 10 dakika gecerlidir." })
    .setTimestamp();
  const row = new ActionRowBuilder().addComponents(
    new ButtonBuilder()
      .setLabel("Riot ile giris yap")
      .setStyle(ButtonStyle.Link)
      .setURL(authUrl)
  );

  await interaction.reply({ embeds: [embed], components: [row], ephemeral: true });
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
  const valorantDb = getValorantDb();
  const linkedValorantUsers = Object.keys(valorantDb.users).length;

  const embed = new EmbedBuilder()
    .setColor(0xf5b301)
    .setTitle("Bot Durumu")
    .addFields(
      { name: "Ses", value: voiceConnection ? "Bağlı" : "Bağlı değil", inline: true },
      { name: "Log kanalı", value: `<#${config.adminLogChannelId}>`, inline: true },
      { name: "Yetkili sayısı", value: `${config.moderatorIds.length}`, inline: true },
      { name: "Toplam uyarı", value: `${warningsCount}`, inline: true },
      { name: "Surum", value: `${BOT_PUBLIC_VERSION} (${BOT_VERSION})`, inline: true },
      { name: "Creator", value: BOT_CREDIT, inline: true },
      { name: "Turnuva kanali", value: `<#${config.tournamentChannelId}>`, inline: true },
      { name: "Turnuva kaynaklari", value: `${config.tournamentSources.length}`, inline: true },
      { name: "Riot baglama kanali", value: `<#${config.valorantLinkChannelId}>`, inline: true },
      { name: "Bagli Riot hesabi", value: `${linkedValorantUsers}`, inline: true },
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
    try {
      const guild = await client.guilds.fetch(config.guildId);
      await guild.commands.set(commands);
      console.log(`Slash komutlar ${guild.name} sunucusuna kaydedildi. Komut sayisi: ${commands.length}`);
      return;
    } catch (error) {
      console.error(`GUILD_ID ile slash komut kaydi basarisiz (${config.guildId}):`, error.message);
      console.error("Cache'teki sunuculara kayit deneniyor.");
    }
  }

  for (const guild of client.guilds.cache.values()) {
    try {
      await guild.commands.set(commands);
      console.log(`Slash komutlar ${guild.name} sunucusuna kaydedildi. Komut sayisi: ${commands.length}`);
    } catch (error) {
      console.error(`${guild.name} slash komut kaydi basarisiz:`, error.message);
      await sendLog(guild, {
        title: "Slash komut kaydi basarisiz",
        description: error.message,
        color: 0xff5c5c
      });
    }
  }
}

async function ensureVoiceConnection() {
  if (voiceReconnectTimer) return;
  let logGuild = null;

  try {
    const channel = await client.channels.fetch(config.voiceChannelId);
    if (!channel || ![ChannelType.GuildVoice, ChannelType.GuildStageVoice].includes(channel.type)) {
      throw new Error("VOICE_CHANNEL_ID bir ses kanalı değil.");
    }
    logGuild = channel.guild;

    const existing = getVoiceConnection(channel.guild.id);
    if (existing?.state.status === VoiceConnectionStatus.Ready) return;
    if (existing) {
      existing.destroy();
    }

    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: channel.guild.id,
      adapterCreator: channel.guild.voiceAdapterCreator,
      selfDeaf: true,
      selfMute: false
    });

    connection.on(VoiceConnectionStatus.Disconnected, async () => {
      console.error("Ses bağlantısı koptu, yeniden bağlanma denenecek.");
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

    connection.on(VoiceConnectionStatus.Destroyed, () => {
      scheduleVoiceReconnect();
    });

    await entersState(connection, VoiceConnectionStatus.Ready, 30_000);
    lastVoiceErrorMessage = "";
    console.log(`Ses kanalına bağlandı: ${channel.name}`);
    await sendLog(channel.guild, {
      title: "Ses bağlantısı aktif",
      description: `Bot <#${channel.id}> kanalına bağlandı.`,
      color: 0x57f287
    });
  } catch (error) {
    console.error("Ses bağlantısı kurulamadı:", error.message);
    if (logGuild) {
      await logVoiceProblem(logGuild, error.message);
    }
    scheduleVoiceReconnect();
  }
}

async function logVoiceProblem(guild, message) {
  const now = Date.now();
  if (message === lastVoiceErrorMessage && now - lastVoiceLogAt < 5 * 60_000) return;

  lastVoiceErrorMessage = message;
  lastVoiceLogAt = now;
  await sendLog(guild, {
    title: "Ses bağlantısı kurulamadı",
    description: `${message}\nSes kanalı: <#${config.voiceChannelId}>\nBot rolüne kanalı görme ve bağlanma izni ver. Bot sesten düşerse otomatik tekrar deneyecek.`,
    color: 0xff5c5c
  });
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
  if (!channel || !channel.isTextBased()) {
    console.error(`Log kanalı bulunamadı veya yazı kanalı değil: ${config.adminLogChannelId}`);
    return;
  }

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

async function handleDebugTextCommand(message) {
  const content = message.content.trim().toLowerCase();
  if (!["!version", "!surum", "!sürüm", "!manager", "!durum"].includes(content)) return false;

  const connection = getVoiceConnection(message.guild.id);
  const status = connection?.state?.status || "yok";
  await message.reply(
    `CREEP Manager ${BOT_PUBLIC_VERSION} (${BOT_VERSION}) aktif.\nLog kanalı: <#${config.adminLogChannelId}>\nSes kanalı: <#${config.voiceChannelId}>\nSes durumu: ${status}`
  );
  return true;
}

async function handleTextFallbackCommand(message) {
  const content = message.content.trim();
  if (!content.startsWith("!")) return false;

  const [rawCommand, ...args] = content.slice(1).trim().split(/\s+/);
  const command = normalizeRankKey(rawCommand);
  if (!command) return false;

  try {
    if (["riotpanel", "riotkurulum"].includes(command)) {
      if (!isAuthorized(message.author.id)) {
        await message.reply("Bu panel kurulum komutunu kullanma yetkin yok.");
        return true;
      }

      const result = await ensureValorantLinkPanel({ guild: message.guild });
      await message.reply(
        result.created
          ? `<#${config.valorantLinkChannelId}> kanalina Riot paneli kuruldu.`
          : `<#${config.valorantLinkChannelId}> kanalindaki mevcut Riot paneli guncellendi.`
      );
      return true;
    }

    if (["riotbagla", "riotlink"].includes(command)) {
      if (message.channelId !== config.valorantLinkChannelId) {
        await message.reply(`Bu komut sadece <#${config.valorantLinkChannelId}> kanalinda kullanilir.`);
        return true;
      }

      const riotId = args.join(" ");
      if (!riotId) {
        await message.reply("Kullanim: `!riotbagla Oyuncu#TR1`");
        return true;
      }

      const statusMessage = await message.reply("Riot hesabin kontrol ediliyor, rank rolu verilecek...");
      const { record, roleResult } = await linkRiotIdToDiscord(message.guild, message.author, riotId, "manual-text");
      await statusMessage.edit({
        content: "Riot hesabin baglandi.",
        embeds: [buildValorantRankEmbed(message.author, record, roleResult)]
      });
      return true;
    }
  } catch (error) {
    console.error("Text fallback command hatasi:", error);
    await message.reply(`Komut hatasi: ${error.message}`).catch(() => null);
    return true;
  }

  return false;
}

async function linkRiotIdToDiscord(guild, user, riotId, method) {
  const parsed = parseRiotId(riotId);
  const rankData = await fetchValorantRank(parsed.name, parsed.tag);
  const roleResult = await applyValorantRankRole(guild, user.id, rankData);
  const valorantDb = getValorantDb();
  const record = {
    discordId: user.id,
    riotName: rankData.name || parsed.name,
    riotTag: rankData.tag || parsed.tag,
    puuid: rankData.puuid || null,
    region: config.valorantRegion,
    platform: config.valorantPlatform,
    rank: rankData.rank,
    rankFamily: rankData.rankFamily,
    rr: rankData.rr,
    elo: rankData.elo,
    lastChange: rankData.lastChange,
    roleId: roleResult.role?.id || null,
    linkMethod: method,
    linkedAt: valorantDb.users[user.id]?.linkedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  valorantDb.users[user.id] = record;
  saveDatabase();
  return { record, roleResult, rankData };
}

function startLinkServer() {
  if (linkServer || !config.riotRedirectUri) return;

  const redirectPath = new URL(config.riotRedirectUri).pathname || "/riot/callback";
  linkServer = http.createServer(async (request, response) => {
    try {
      const requestUrl = new URL(request.url, `http://${request.headers.host || "localhost"}`);

      if (requestUrl.pathname === "/health") {
        sendHtml(response, 200, "OK");
        return;
      }

      if (requestUrl.pathname !== redirectPath) {
        sendHtml(response, 404, "Not found");
        return;
      }

      await handleRiotOAuthCallback(requestUrl, response);
    } catch (error) {
      console.error("Riot callback hatasi:", error);
      sendHtml(response, 500, renderRiotCallbackPage("Hata", error.message, false));
    }
  });

  linkServer.listen(config.linkServerPort, "0.0.0.0", () => {
    console.log(`Riot link server ${config.linkServerPort} portunda aktif.`);
  });

  linkServer.on("error", (error) => {
    console.error("Riot link server baslatilamadi:", error.message);
  });
}

async function ensureValorantLinkPanel(options = {}) {
  const guild = options.guild || client.guilds.cache.first();
  if (!guild || !config.valorantLinkChannelId) return { created: false, updated: false };

  const channel = await guild.channels.fetch(config.valorantLinkChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) return { created: false, updated: false };

  const valorantDb = getValorantDb();
  if (!options.forceNew && valorantDb.panelMessageId) {
    const existing = await channel.messages.fetch(valorantDb.panelMessageId).catch(() => null);
    if (existing) {
      await existing.edit(buildValorantPanelPayload()).catch(() => null);
      return { created: false, updated: true, messageId: existing.id };
    }
  }

  const message = await channel.send(buildValorantPanelPayload());
  valorantDb.panelMessageId = message.id;
  valorantDb.panelChannelId = channel.id;
  saveDatabase();
  return { created: true, updated: false, messageId: message.id };
}

function buildValorantPanelPayload() {
  const embed = new EmbedBuilder()
    .setColor(0xff4655)
    .setTitle("Valorant Rank Rol Sistemi")
    .setDescription("Riot hesabi bagla, bot rankini okuyup sunucudaki rank rolunu otomatik versin. Riot RSO keyleri gelene kadar gecici komutla baglama da acik.")
    .addFields(
      { name: "Rol sistemi", value: "Demir, Bronz, Gumus, Altin, Platin, Elmas, Yucelik, Immortal, Radiant", inline: false },
      { name: "Guncelleme", value: `${config.valorantCheckIntervalMinutes} dakikada bir`, inline: true },
      { name: "Gecici komut", value: "`/riot-bagla riot_id:Oyuncu#TR1`", inline: false },
      { name: "Buton", value: isRiotOauthConfigured() ? "Riot resmi girisi aktif." : "Riot keyler gelince aktif olacak.", inline: false }
    )
    .setFooter({ text: `v${BOT_VERSION} | ${BOT_CREDIT}` })
    .setTimestamp();
  const manualButton = new ButtonBuilder()
    .setCustomId(RIOT_MANUAL_BUTTON_ID)
    .setLabel("Riot ID ile bagla")
    .setStyle(ButtonStyle.Success);
  const oauthButton = new ButtonBuilder()
    .setCustomId(RIOT_LINK_BUTTON_ID)
    .setLabel("Riot resmi giris")
    .setStyle(ButtonStyle.Primary)
    .setDisabled(!isRiotOauthConfigured());
  const row = new ActionRowBuilder().addComponents(manualButton, oauthButton);

  return { embeds: [embed], components: [row] };
}

function assertRiotOauthConfigured() {
  const missing = [];
  if (!config.riotClientId) missing.push("RIOT_RSO_CLIENT_ID");
  if (!config.riotClientSecret) missing.push("RIOT_RSO_CLIENT_SECRET");
  if (!config.riotRedirectUri) missing.push("RIOT_RSO_REDIRECT_URI");

  if (missing.length > 0) {
    throw new Error(`Riot OAuth ayarlari eksik: ${missing.join(", ")}`);
  }
}

function isRiotOauthConfigured() {
  return Boolean(config.riotClientId && config.riotClientSecret && config.riotRedirectUri);
}

function createRiotOAuthState(guildId, discordId) {
  const state = crypto.randomBytes(24).toString("hex");
  const valorantDb = getValorantDb();
  valorantDb.oauthStates ||= {};
  valorantDb.oauthStates[state] = {
    guildId,
    discordId,
    createdAt: Date.now()
  };
  saveDatabase();
  return state;
}

function buildRiotAuthorizeUrl(state) {
  const url = new URL("https://auth.riotgames.com/authorize");
  url.searchParams.set("client_id", config.riotClientId);
  url.searchParams.set("redirect_uri", config.riotRedirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.riotScopes);
  url.searchParams.set("state", state);
  return url.toString();
}

async function handleRiotOAuthCallback(requestUrl, response) {
  const error = requestUrl.searchParams.get("error");
  if (error) {
    sendHtml(response, 400, renderRiotCallbackPage("Riot girisi iptal edildi", error, false));
    return;
  }

  const code = requestUrl.searchParams.get("code");
  const state = requestUrl.searchParams.get("state");
  if (!code || !state) {
    sendHtml(response, 400, renderRiotCallbackPage("Eksik bilgi", "Riot callback code/state eksik geldi.", false));
    return;
  }

  const stateRecord = consumeRiotOAuthState(state);
  if (!stateRecord) {
    sendHtml(response, 400, renderRiotCallbackPage("Link gecersiz", "Bu baglanti suresi dolmus veya daha once kullanilmis.", false));
    return;
  }

  const tokens = await exchangeRiotCodeForToken(code);
  const account = await fetchRiotAccountMe(tokens.access_token);
  const guild = await client.guilds.fetch(stateRecord.guildId).catch(() => null);
  if (!guild) {
    throw new Error("Discord sunucusu bulunamadi.");
  }

  const rankData = account.puuid
    ? await fetchValorantRankByPuuid(account.puuid, account.gameName, account.tagLine)
    : await fetchValorantRank(account.gameName, account.tagLine);
  const roleResult = await applyValorantRankRole(guild, stateRecord.discordId, rankData);
  const user = await client.users.fetch(stateRecord.discordId).catch(() => null);
  const valorantDb = getValorantDb();

  valorantDb.users[stateRecord.discordId] = {
    discordId: stateRecord.discordId,
    riotName: rankData.name || account.gameName,
    riotTag: rankData.tag || account.tagLine,
    puuid: rankData.puuid || account.puuid || null,
    region: config.valorantRegion,
    platform: config.valorantPlatform,
    rank: rankData.rank,
    rankFamily: rankData.rankFamily,
    rr: rankData.rr,
    elo: rankData.elo,
    lastChange: rankData.lastChange,
    roleId: roleResult.role?.id || null,
    linkedAt: valorantDb.users[stateRecord.discordId]?.linkedAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  saveDatabase();

  await sendLog(guild, {
    title: "Riot hesabi baglandi",
    description: `${user?.tag || stateRecord.discordId} -> ${valorantDb.users[stateRecord.discordId].riotName}#${valorantDb.users[stateRecord.discordId].riotTag}`,
    color: 0x57f287,
    fields: [
      { name: "Rank", value: rankData.rank || "Unrated", inline: true },
      { name: "Rol", value: roleResult.role ? `<@&${roleResult.role.id}>` : "Rol bulunamadi", inline: true }
    ]
  });

  sendHtml(
    response,
    200,
    renderRiotCallbackPage(
      "Riot hesabin baglandi",
      `${rankData.name || account.gameName}#${rankData.tag || account.tagLine} hesabi baglandi. Rank: ${rankData.rank || "Unrated"}. Discord'a donebilirsin.`,
      true
    )
  );
}

function consumeRiotOAuthState(state) {
  const valorantDb = getValorantDb();
  valorantDb.oauthStates ||= {};
  const record = valorantDb.oauthStates[state];
  delete valorantDb.oauthStates[state];
  cleanupRiotOAuthStates(valorantDb);
  saveDatabase();

  if (!record) return null;
  if (Date.now() - Number(record.createdAt || 0) > 10 * 60_000) return null;
  return record;
}

function cleanupRiotOAuthStates(valorantDb = getValorantDb()) {
  valorantDb.oauthStates ||= {};
  const now = Date.now();
  for (const [state, record] of Object.entries(valorantDb.oauthStates)) {
    if (now - Number(record.createdAt || 0) > 10 * 60_000) {
      delete valorantDb.oauthStates[state];
    }
  }
}

async function exchangeRiotCodeForToken(code) {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: config.riotRedirectUri
  });
  const credentials = Buffer.from(`${config.riotClientId}:${config.riotClientSecret}`).toString("base64");
  const response = await fetch("https://auth.riotgames.com/token", {
    method: "POST",
    headers: {
      authorization: `Basic ${credentials}`,
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json"
    },
    body
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.error_description || payload.error || `Riot token HTTP ${response.status}`);
  }
  return payload;
}

async function fetchRiotAccountMe(accessToken) {
  const accountUrl = `https://${config.riotAccountRegion}.api.riotgames.com/riot/account/v1/accounts/me`;
  const response = await fetch(accountUrl, {
    headers: {
      authorization: `Bearer ${accessToken}`,
      accept: "application/json"
    }
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload.message || `Riot account HTTP ${response.status}`);
  }

  return {
    puuid: payload.puuid,
    gameName: payload.gameName || payload.game_name || payload.name,
    tagLine: payload.tagLine || payload.tag_line || payload.tag
  };
}

function sendHtml(response, statusCode, body) {
  response.writeHead(statusCode, { "content-type": "text/html; charset=utf-8" });
  response.end(body);
}

function renderRiotCallbackPage(title, message, ok) {
  const color = ok ? "#57f287" : "#ff5c5c";
  return `<!doctype html>
<html lang="tr">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <style>
    body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #08090d; color: #f4f5f8; font-family: Arial, sans-serif; }
    main { width: min(560px, calc(100vw - 32px)); border: 1px solid #272a33; border-radius: 12px; padding: 28px; background: #14161d; }
    h1 { margin: 0 0 12px; color: ${color}; font-size: 28px; }
    p { margin: 0; line-height: 1.6; color: #d7d9e0; }
  </style>
</head>
<body>
  <main>
    <h1>${escapeHtml(title)}</h1>
    <p>${escapeHtml(message)}</p>
  </main>
</body>
</html>`;
}

function escapeHtml(value) {
  return String(value || "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function assertValorantChannel(interaction, options = {}) {
  if (!interaction.guild) {
    throw new Error("Bu komut sadece sunucuda kullanilabilir.");
  }

  if (options.allowModeratorAnywhere && isAuthorized(interaction.user.id)) return;

  if (interaction.channelId !== config.valorantLinkChannelId) {
    throw new Error(`Bu komut sadece <#${config.valorantLinkChannelId}> kanalinda kullanilir.`);
  }
}

function scheduleValorantRankWatcher() {
  const intervalMs = Math.max(config.valorantCheckIntervalMinutes, 10) * 60_000;

  const firstRun = setTimeout(async () => {
    await runValorantRankWatcher("startup");
  }, 35_000);
  firstRun.unref();

  const interval = setInterval(async () => {
    await runValorantRankWatcher("interval");
  }, intervalMs);
  interval.unref();
}

async function runValorantRankWatcher(source) {
  for (const guild of client.guilds.cache.values()) {
    try {
      const result = await syncValorantRanks(guild, { limit: 1000 });
      if (result.updated > 0 || result.failed > 0) {
        await sendLog(guild, {
          title: "Valorant rank guncelleme",
          description: `Kaynak: ${source}\nBasarili: ${result.updated}\nHata: ${result.failed}\nAtlanan: ${result.skipped}`,
          color: result.failed > 0 ? 0xffc857 : 0x57f287
        });
      }
    } catch (error) {
      console.error("Valorant rank watcher hatasi:", error);
      await sendLog(guild, {
        title: "Valorant rank watcher hatasi",
        description: error.message,
        color: 0xff5c5c
      });
    }
  }
}

async function syncValorantRanks(guild, options = {}) {
  const valorantDb = getValorantDb();
  const entries = Object.entries(valorantDb.users).slice(0, options.limit || 1000);
  const result = { updated: 0, failed: 0, skipped: 0 };

  for (const [discordId] of entries) {
    const one = await syncOneValorantUser(guild, discordId);
    if (one.ok) result.updated += 1;
    else if (one.skipped) result.skipped += 1;
    else result.failed += 1;
    await sleep(750);
  }

  valorantDb.lastSyncAt = new Date().toISOString();
  saveDatabase();
  return result;
}

async function syncOneValorantUser(guild, discordId) {
  const valorantDb = getValorantDb();
  const record = valorantDb.users[discordId];
  if (!record) return { ok: false, skipped: true, error: "Kayit yok" };

  const member = await guild.members.fetch(discordId).catch(() => null);
  if (!member) {
    record.lastError = "Uye sunucuda bulunamadi";
    record.updatedAt = new Date().toISOString();
    saveDatabase();
    return { ok: false, skipped: true, error: record.lastError };
  }

  try {
    const rankData = record.puuid
      ? await fetchValorantRankByPuuid(record.puuid, record.riotName, record.riotTag)
      : await fetchValorantRank(record.riotName, record.riotTag);
    const roleResult = await applyValorantRankRole(guild, discordId, rankData);
    const updatedRecord = updateValorantRecord(discordId, record, rankData, roleResult.role?.id || null);
    return { ok: true, rank: updatedRecord.rank, role: roleResult.role?.name || null };
  } catch (error) {
    record.lastError = error.message;
    record.updatedAt = new Date().toISOString();
    saveDatabase();
    return { ok: false, error: error.message };
  }
}

async function fetchValorantRank(name, tag) {
  try {
    const payload = await valorantApiGet(
      `/valorant/v3/mmr/${config.valorantRegion}/${config.valorantPlatform}/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`
    );
    return normalizeValorantRank(payload.data, name, tag);
  } catch (error) {
    if (error.status !== 404) throw error;

    const account = await fetchValorantAccount(name, tag);
    return {
      name: account.name || name,
      tag: account.tag || tag,
      puuid: account.puuid || null,
      rank: "Unrated",
      rankFamily: null,
      rr: null,
      elo: null,
      lastChange: null
    };
  }
}

async function fetchValorantRankByPuuid(puuid, fallbackName, fallbackTag) {
  try {
    const payload = await valorantApiGet(
      `/valorant/v3/by-puuid/mmr/${config.valorantRegion}/${config.valorantPlatform}/${encodeURIComponent(puuid)}`
    );
    return normalizeValorantRank(payload.data, fallbackName, fallbackTag);
  } catch (error) {
    if (error.status !== 404) throw error;

    return {
      name: fallbackName,
      tag: fallbackTag,
      puuid,
      rank: "Unrated",
      rankFamily: null,
      rr: null,
      elo: null,
      lastChange: null
    };
  }
}

async function fetchValorantAccount(name, tag) {
  const payload = await valorantApiGet(
    `/valorant/v2/account/${encodeURIComponent(name)}/${encodeURIComponent(tag)}`
  );
  return payload.data || {};
}

async function valorantApiGet(pathname, attempt = 1) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);
  const url = new URL(pathname, config.valorantApiBaseUrl).toString();

  try {
    const headers = {
      accept: "application/json",
      "user-agent": `CREEP-Manager/${BOT_VERSION}`
    };

    if (config.valorantApiKey) {
      headers.authorization = config.valorantApiKey;
    }

    const response = await fetch(url, {
      headers,
      signal: controller.signal
    });
    const text = await response.text();
    let payload = {};

    try {
      payload = text ? JSON.parse(text) : {};
    } catch {
      payload = { raw: text };
    }

    if (!response.ok) {
      const message = payload?.errors?.[0]?.message || payload?.message || `HTTP ${response.status}`;
      const error = new Error(message);
      error.status = response.status;
      throw error;
    }

    return payload;
  } catch (error) {
    const transient =
      VALORANT_TRANSIENT_STATUS.has(error.status) ||
      VALORANT_TRANSIENT_CODES.has(error.code) ||
      VALORANT_TRANSIENT_CODES.has(error.name);

    if (transient && attempt < 3) {
      await sleep(1_000 * attempt);
      return valorantApiGet(pathname, attempt + 1);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }
}

function normalizeValorantRank(data, fallbackName, fallbackTag) {
  const account = data?.account || {};
  const current = data?.current || data?.current_data || {};
  const tier = current?.tier || {};
  const rank =
    tier.name ||
    current.currenttier_patched ||
    current.currenttierpatched ||
    data?.currenttierpatched ||
    "Unrated";

  return {
    name: account.name || data?.name || fallbackName,
    tag: account.tag || data?.tag || fallbackTag,
    puuid: account.puuid || data?.puuid || null,
    rank,
    rankFamily: getValorantRankFamily(rank),
    rr: current.rr ?? current.ranking_in_tier ?? null,
    elo: current.elo ?? null,
    lastChange: current.last_change ?? current.mmr_change_to_last_game ?? null
  };
}

async function applyValorantRankRole(guild, discordId, rankData) {
  const member = await guild.members.fetch(discordId).catch(() => null);
  if (!member) {
    return { role: null, added: false, removed: 0, warning: "Uye sunucuda bulunamadi" };
  }

  const roleMappings = await resolveValorantRankRoles(guild);
  const targetRole = rankData.rankFamily ? roleMappings.get(rankData.rankFamily) : null;
  const managedRoles = [...new Set([...roleMappings.values()].filter(Boolean))];
  const me = guild.members.me;
  const canManageRoles = me.permissions.has(PermissionFlagsBits.ManageRoles);
  let removed = 0;
  let added = false;
  const warnings = [];

  if (!canManageRoles) {
    return { role: targetRole, added, removed, warning: "Botta Manage Roles yetkisi yok" };
  }

  for (const role of managedRoles) {
    if (targetRole && role.id === targetRole.id) continue;
    if (!member.roles.cache.has(role.id)) continue;
    if (role.position >= me.roles.highest.position) {
      warnings.push(`${role.name} rolu bot rolunden yukarida`);
      continue;
    }

    await member.roles.remove(role, "Valorant rank rolu guncellendi");
    removed += 1;
  }

  if (targetRole) {
    if (targetRole.position >= me.roles.highest.position) {
      warnings.push(`${targetRole.name} rolu bot rolunden yukarida`);
    } else if (!member.roles.cache.has(targetRole.id)) {
      await member.roles.add(targetRole, `Valorant rank: ${rankData.rank}`);
      added = true;
    }
  } else if (config.valorantClearMissingRole && rankData.rankFamily) {
    warnings.push(`${rankData.rank} icin rol bulunamadi`);
  }

  return {
    role: targetRole || null,
    added,
    removed,
    warning: warnings.join("; ") || null
  };
}

async function removeValorantRankRoles(guild, discordId) {
  const member = await guild.members.fetch(discordId).catch(() => null);
  if (!member || !guild.members.me.permissions.has(PermissionFlagsBits.ManageRoles)) return 0;

  const roleMappings = await resolveValorantRankRoles(guild);
  let removed = 0;

  for (const role of new Set([...roleMappings.values()].filter(Boolean))) {
    if (!member.roles.cache.has(role.id)) continue;
    if (role.position >= guild.members.me.roles.highest.position) continue;

    await member.roles.remove(role, "Riot baglantisi silindi");
    removed += 1;
  }

  return removed;
}

async function resolveValorantRankRoles(guild) {
  await guild.roles.fetch().catch(() => null);
  const mappings = new Map();

  for (const family of VALORANT_RANK_FAMILIES) {
    const configuredId =
      config.valorantRoleIds[family.key] ||
      config.valorantRoleIds[normalizeRankKey(family.label)] ||
      family.aliases.map((alias) => config.valorantRoleIds[normalizeRankKey(alias)]).find(Boolean);

    if (configuredId) {
      const configuredRole = guild.roles.cache.get(configuredId) || await guild.roles.fetch(configuredId).catch(() => null);
      if (configuredRole) {
        mappings.set(family.key, configuredRole);
        continue;
      }
    }

    const role = findValorantRankRoleByName(guild, family);
    if (role) mappings.set(family.key, role);
  }

  return mappings;
}

function findValorantRankRoleByName(guild, family) {
  const aliases = [family.label, family.key, ...family.aliases].map(normalizeRankKey);

  const matches = guild.roles.cache
    .filter((role) => {
      const roleName = normalizeRankKey(role.name);
      return aliases.some((alias) => roleName === alias || roleName.includes(alias));
    })
    .map((role) => ({
      role,
      normalizedName: normalizeRankKey(role.name),
      exact: aliases.includes(normalizeRankKey(role.name))
    }));

  return matches
    .sort((left, right) => {
      if (left.exact !== right.exact) return left.exact ? -1 : 1;
      return left.normalizedName.length - right.normalizedName.length;
    })[0]?.role || null;
}

function updateValorantRecord(discordId, previousRecord, rankData, roleId) {
  const valorantDb = getValorantDb();
  const updated = {
    ...previousRecord,
    discordId,
    riotName: rankData.name || previousRecord.riotName,
    riotTag: rankData.tag || previousRecord.riotTag,
    puuid: rankData.puuid || previousRecord.puuid || null,
    region: config.valorantRegion,
    platform: config.valorantPlatform,
    rank: rankData.rank,
    rankFamily: rankData.rankFamily,
    rr: rankData.rr,
    elo: rankData.elo,
    lastChange: rankData.lastChange,
    roleId,
    lastError: null,
    updatedAt: new Date().toISOString()
  };

  valorantDb.users[discordId] = updated;
  saveDatabase();
  return updated;
}

function buildValorantRankEmbed(user, record, roleResult = {}) {
  const rankLabel = record.rank || "Unrated";
  const familyLabel = getValorantRankFamilyLabel(record.rankFamily) || "Rol yok";
  const rrText = record.rr === null || record.rr === undefined ? "Bilinmiyor" : `${record.rr} RR`;
  const eloText = record.elo === null || record.elo === undefined ? "Bilinmiyor" : `${record.elo}`;
  const changeText = record.lastChange === null || record.lastChange === undefined ? "Bilinmiyor" : `${record.lastChange > 0 ? "+" : ""}${record.lastChange}`;

  const embed = new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle("Valorant Rank Baglantisi")
    .setDescription(`${user} hesabi: **${record.riotName}#${record.riotTag}**`)
    .addFields(
      { name: "Rank", value: rankLabel, inline: true },
      { name: "Rol ailesi", value: familyLabel, inline: true },
      { name: "Verilen rol", value: roleResult.role ? `<@&${roleResult.role.id}>` : "Rol bulunamadi", inline: true },
      { name: "RR", value: rrText, inline: true },
      { name: "ELO", value: eloText, inline: true },
      { name: "Son RR degisimi", value: changeText, inline: true }
    )
    .setFooter({ text: `Bolge: ${record.region || config.valorantRegion} | Platform: ${record.platform || config.valorantPlatform}` })
    .setTimestamp();

  if (roleResult.warning) {
    embed.addFields({ name: "Uyari", value: roleResult.warning.slice(0, 1024), inline: false });
  }

  return embed;
}

function parseRiotId(input) {
  const value = String(input || "").trim();
  const [name, ...tagParts] = value.split("#");
  const tag = tagParts.join("#");

  if (!name || !tag) {
    throw new Error("Riot ID formati `Oyuncu#TR1` seklinde olmali.");
  }

  if (name.length > 32 || tag.length > 12) {
    throw new Error("Riot ID cok uzun gorunuyor.");
  }

  return { name: name.trim(), tag: tag.trim() };
}

function getValorantRankFamily(rank) {
  const normalized = normalizeRankKey(rank);
  if (!normalized || normalized.includes("unrated") || normalized.includes("unranked")) return null;

  for (const family of VALORANT_RANK_FAMILIES) {
    const aliases = [family.key, family.label, ...family.aliases].map(normalizeRankKey);
    if (aliases.some((alias) => normalized.includes(alias))) return family.key;
  }

  return null;
}

function getValorantRankFamilyLabel(key) {
  return VALORANT_RANK_FAMILIES.find((family) => family.key === key)?.label || null;
}

function getValorantDb() {
  db.valorant ||= { users: {}, lastSyncAt: null };
  db.valorant.users ||= {};
  return db.valorant;
}

function normalizeRankKey(value) {
  return normalizeForSearch(value)
    .replace(/[^a-z0-9]+/g, "")
    .trim();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function scheduleTournamentWatcher() {
  const intervalMs = Math.max(config.tournamentCheckIntervalMinutes, 15) * 60_000;

  const firstRun = setTimeout(async () => {
    await runTournamentWatcher("startup");
  }, 20_000);
  firstRun.unref();

  const interval = setInterval(async () => {
    await runTournamentWatcher("interval");
  }, intervalMs);
  interval.unref();
}

async function runTournamentWatcher(source) {
  try {
    const scan = await scanTournamentSources();
    const posted = await postTournamentCandidates(scan.candidates, { source, force: false });

    if (posted > 0 || scan.errors.length > 0) {
      await logToAdmin(
        null,
        "Turnuva tarama",
        `Kaynak: ${source}\nTaranan: ${scan.checkedUrls}\nAday: ${scan.candidates.length}\nAtılan: ${posted}\nHata: ${scan.errors.length}`
      );
    }
  } catch (error) {
    console.error("Turnuva tarama hatasi:", error);
    await logToAdmin(null, "Turnuva tarama hatasi", error.message);
  }
}

async function scanTournamentSources() {
  const checked = new Set();
  const analyses = [];
  const errors = [];

  for (const sourceUrl of config.tournamentSources) {
    const sourceAnalysis = await analyzeAndStore(sourceUrl);
    if (!sourceAnalysis) continue;

    const linkLimit = Math.max(config.tournamentMaxLinksPerSource, 0);
    for (const link of sourceAnalysis.links.slice(0, linkLimit)) {
      await analyzeAndStore(link.url);
    }
  }

  const candidates = dedupeTournamentCandidates(
    analyses
      .filter((analysis) => analysis.isCandidate)
      .sort((left, right) => right.score - left.score)
  );

  const tournamentDb = getTournamentDb();
  tournamentDb.lastScanAt = new Date().toISOString();
  tournamentDb.lastCandidateCount = candidates.length;
  saveDatabase();

  return {
    candidates,
    errors,
    checkedUrls: checked.size
  };

  async function analyzeAndStore(rawUrl) {
    let url = String(rawUrl || "");

    try {
      url = normalizeUrl(rawUrl);
      if (checked.has(url)) return null;
      checked.add(url);

      const analysis = await analyzeWebsite(url, { collectLinks: true });
      analyses.push(analysis);
      return analysis;
    } catch (error) {
      errors.push({ url, error: error.message });
      return null;
    }
  }
}

async function analyzeWebsite(rawUrl, options = {}) {
  const url = normalizeUrl(rawUrl);
  const html = await fetchUrlText(url);
  const $ = cheerio.load(html);

  $("script, style, noscript, svg").remove();

  const title = normalizeWhitespace(
    $("title").first().text() ||
      $('meta[property="og:title"]').attr("content") ||
      new URL(url).hostname
  );
  const description = normalizeWhitespace(
    $('meta[name="description"]').attr("content") ||
      $('meta[property="og:description"]').attr("content") ||
      ""
  );
  const bodyText = normalizeWhitespace($("body").text()).slice(0, 80_000);
  const links = options.collectLinks ? extractTournamentLinks($, url) : [];
  const scoring = scoreTournamentAnalysis({ url, title, description, bodyText });

  return {
    url,
    title: title || new URL(url).hostname,
    description,
    bodyText,
    links,
    score: scoring.score,
    reasons: scoring.reasons,
    isCandidate: scoring.isCandidate,
    snippets: extractTournamentSnippets(bodyText)
  };
}

async function fetchUrlText(url) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 15_000);

  try {
    const response = await fetch(url, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "user-agent": "CREEP-Manager-Tournament-Watcher/1.1 (+https://github.com/VakoranV/creep-manager)",
        accept: "text/html,application/xhtml+xml,application/xml,text/plain;q=0.9,*/*;q=0.8"
      }
    });

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }

    const contentType = response.headers.get("content-type") || "";
    if (
      contentType &&
      !contentType.includes("text") &&
      !contentType.includes("html") &&
      !contentType.includes("xml")
    ) {
      throw new Error(`Desteklenmeyen icerik tipi: ${contentType}`);
    }

    return await response.text();
  } finally {
    clearTimeout(timeout);
  }
}

function scoreTournamentAnalysis({ url, title, description, bodyText }) {
  const currentYear = new Date().getFullYear();
  const corpus = normalizeForSearch(`${url} ${title} ${description} ${bodyText}`);
  const tournamentMatches = countKeywordMatches(corpus, TOURNAMENT_KEYWORDS);
  const turkeyMatches = countKeywordMatches(corpus, TURKEY_KEYWORDS);
  const joinMatches = countKeywordMatches(corpus, JOIN_KEYWORDS);
  const years = [...corpus.matchAll(/\b20\d{2}\b/g)].map((match) => Number(match[0]));
  const hasFutureYear = years.some((year) => year >= currentYear);
  const onlyOldYears = years.length > 0 && Math.max(...years) < currentYear;
  const hasCalendarSignal = matchesAnyKeyword(corpus, ["takvim", "calendar", "program", "event", "events"]);

  let score = 0;
  score += Math.min(tournamentMatches, 6) * 2;
  score += Math.min(turkeyMatches, 5) * 2;
  score += Math.min(joinMatches, 5) * 3;
  if (hasFutureYear) score += 3;
  if (hasCalendarSignal) score += 2;
  if (onlyOldYears) score -= 8;

  const reasons = [];
  if (tournamentMatches > 0) reasons.push("turnuva/espor kelimeleri bulundu");
  if (turkeyMatches > 0) reasons.push("Turkiye veya online katilim sinyali var");
  if (joinMatches > 0) reasons.push("kayit/katilim sinyali var");
  if (hasFutureYear) reasons.push(`${currentYear}+ tarih sinyali var`);
  if (hasCalendarSignal) reasons.push("takvim/program sinyali var");
  if (onlyOldYears) reasons.push("eski tarih agirlikli olabilir");

  return {
    score,
    reasons,
    isCandidate:
      score >= 7 &&
      tournamentMatches > 0 &&
      turkeyMatches > 0 &&
      !onlyOldYears &&
      (joinMatches > 0 || hasFutureYear || hasCalendarSignal)
  };
}

function extractTournamentLinks($, pageUrl) {
  const links = [];
  const seen = new Set();

  $("a[href]").each((_, element) => {
    const text = normalizeWhitespace($(element).text()).slice(0, 160);
    const href = $(element).attr("href");
    const url = resolveUrl(href, pageUrl);
    if (!url || seen.has(url)) return;

    const haystack = normalizeForSearch(`${text} ${url}`);
    const hasSignal =
      matchesAnyKeyword(haystack, TOURNAMENT_KEYWORDS) ||
      matchesAnyKeyword(haystack, JOIN_KEYWORDS) ||
      matchesAnyKeyword(haystack, ["event", "events", "takvim", "program"]);

    if (!hasSignal) return;

    seen.add(url);
    links.push({
      url,
      text: text || url,
      score: countKeywordMatches(haystack, TOURNAMENT_KEYWORDS) + countKeywordMatches(haystack, JOIN_KEYWORDS)
    });
  });

  return links.sort((left, right) => right.score - left.score).slice(0, 20);
}

function extractTournamentSnippets(text) {
  const sentences = text
    .split(/(?<=[.!?])\s+|\n+/)
    .map((line) => normalizeWhitespace(line))
    .filter((line) => line.length > 40 && line.length < 500);

  const scored = sentences
    .map((sentence) => {
      const normalized = normalizeForSearch(sentence);
      const score =
        countKeywordMatches(normalized, TOURNAMENT_KEYWORDS) +
        countKeywordMatches(normalized, TURKEY_KEYWORDS) +
        countKeywordMatches(normalized, JOIN_KEYWORDS) * 2;
      return { sentence, score };
    })
    .filter((item) => item.score > 0)
    .sort((left, right) => right.score - left.score);

  return scored.slice(0, 3).map((item) => item.sentence);
}

async function postTournamentCandidates(candidates, options = {}) {
  if (!config.tournamentChannelId) return 0;

  const channel = await client.channels.fetch(config.tournamentChannelId).catch(() => null);
  if (!channel || !channel.isTextBased()) {
    throw new Error(`Turnuva kanali bulunamadi: ${config.tournamentChannelId}`);
  }

  const tournamentDb = getTournamentDb();
  let posted = 0;

  for (const candidate of candidates.slice(0, config.tournamentMaxPostsPerScan)) {
    const id = tournamentCandidateId(candidate);
    if (!options.force && tournamentDb.posted[id]) continue;

    await channel.send({ embeds: [buildTournamentEmbed(candidate)] });
    tournamentDb.posted[id] = {
      title: candidate.title,
      url: candidate.url,
      postedAt: new Date().toISOString(),
      source: options.source || "auto"
    };
    posted += 1;
  }

  if (posted > 0) saveDatabase();
  return posted;
}

function buildTournamentEmbed(candidate) {
  const snippets = candidate.snippets.length > 0
    ? candidate.snippets.join("\n\n")
    : candidate.description || "Bu kaynakta Turkiye/online katilim icin turnuva sinyali bulundu.";

  return new EmbedBuilder()
    .setColor(0x57f287)
    .setTitle(truncate(candidate.title || "Turnuva firsati", 250))
    .setURL(candidate.url)
    .setDescription(truncate(snippets, 900))
    .addFields(
      { name: "Kaynak", value: truncate(new URL(candidate.url).hostname, 1024), inline: true },
      { name: "Analiz skoru", value: `${candidate.score}`, inline: true },
      {
        name: "Neden bulundu?",
        value: truncate(candidate.reasons.join(", ") || "Turnuva sinyali var", 1024),
        inline: false
      },
      { name: "Link", value: candidate.url, inline: false }
    )
    .setFooter({ text: `Turnuva takip | v${BOT_VERSION} | ${BOT_CREDIT}` })
    .setTimestamp();
}

function buildSiteAnalysisEmbed(analysis) {
  const snippets = analysis.snippets.length > 0
    ? analysis.snippets.join("\n\n")
    : analysis.description || "Bu sitede net turnuva parcasi bulunamadi.";
  const topLinks = analysis.links
    .slice(0, 5)
    .map((link, index) => `${index + 1}. ${link.text}: ${link.url}`)
    .join("\n");

  const embed = new EmbedBuilder()
    .setColor(analysis.isCandidate ? 0x57f287 : 0xffc857)
    .setTitle(truncate(`Site analiz: ${analysis.title}`, 250))
    .setURL(analysis.url)
    .setDescription(truncate(snippets, 900))
    .addFields(
      { name: "Sonuc", value: analysis.isCandidate ? "Turnuva adayi" : "Zayif sinyal", inline: true },
      { name: "Skor", value: `${analysis.score}`, inline: true },
      {
        name: "Neden",
        value: truncate(analysis.reasons.join(", ") || "Belirgin sinyal yok", 1024),
        inline: false
      }
    )
    .setFooter({ text: `Site analiz | v${BOT_VERSION} | ${BOT_CREDIT}` })
    .setTimestamp();

  if (topLinks) {
    embed.addFields({ name: "Ilgili linkler", value: truncate(topLinks, 1024), inline: false });
  }

  return embed;
}

function getTournamentDb() {
  db.tournaments ||= { posted: {}, lastScanAt: null, lastCandidateCount: 0 };
  db.tournaments.posted ||= {};
  return db.tournaments;
}

function dedupeTournamentCandidates(candidates) {
  const byUrl = new Map();

  for (const candidate of candidates) {
    const key = normalizeUrl(candidate.url).toLowerCase();
    const existing = byUrl.get(key);
    if (!existing || candidate.score > existing.score) {
      byUrl.set(key, candidate);
    }
  }

  return [...byUrl.values()];
}

function tournamentCandidateId(candidate) {
  return crypto
    .createHash("sha1")
    .update(`${normalizeUrl(candidate.url)}|${candidate.title}`)
    .digest("hex");
}

function normalizeUrl(rawUrl) {
  const parsed = new URL(String(rawUrl).trim());
  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error("Sadece http/https linkleri desteklenir.");
  }
  parsed.hash = "";
  return parsed.toString();
}

function resolveUrl(href, pageUrl) {
  if (!href) return null;

  try {
    return normalizeUrl(new URL(href, pageUrl).toString());
  } catch {
    return null;
  }
}

function matchesAnyKeyword(text, keywords) {
  return keywords.some((keyword) => text.includes(normalizeForSearch(keyword)));
}

function countKeywordMatches(text, keywords) {
  return keywords.reduce((total, keyword) => {
    return total + (text.includes(normalizeForSearch(keyword)) ? 1 : 0);
  }, 0);
}

function normalizeForSearch(value) {
  return String(value || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizeWhitespace(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function truncate(value, maxLength) {
  const text = String(value || "");
  if (text.length <= maxLength) return text;
  return `${text.slice(0, Math.max(maxLength - 3, 0))}...`;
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

function parseList(value, fallback = []) {
  const parsed = String(value || "")
    .split(/[\n,|]+/)
    .map((item) => item.trim())
    .filter(Boolean);

  return parsed.length > 0 ? parsed : fallback;
}

function parseKeyValueMap(value) {
  return String(value || "")
    .split(/[\n,|]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .reduce((map, item) => {
      const [rawKey, ...rawValue] = item.split("=");
      const key = normalizeRankKey(rawKey);
      const val = rawValue.join("=").trim();
      if (key && val) map[key] = val;
      return map;
    }, {});
}

function parseBoolean(value, fallback = false) {
  if (value === undefined || value === null || value === "") return fallback;
  return ["1", "true", "yes", "evet", "on"].includes(String(value).toLowerCase().trim());
}

function uniqueStrings(values) {
  return [...new Set(values.map((value) => String(value || "").trim()).filter(Boolean))];
}

function parseCsv(value) {
  return String(value || "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

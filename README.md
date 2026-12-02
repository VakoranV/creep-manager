# CREEP Manager

English: Discord moderation bot for a single server. It stays in a voice channel, writes an admin log, and limits commands to the user IDs in `.env`. It also watches tournament posts and Valorant account linking. Node.js 20 and Discord.js 14.

Slash komutlu moderasyon botu. Belirlenen ses kanalında durur, admin log tutar ve komutları yalnızca `.env` içindeki moderatör listesine açar. Anti-nuke ve anti-spam kontrolleri de burada.

## Çalıştırma

```bash
npm install
cp .env.example .env
npm run doctor
npm start
```

Linux üzerinde pm2:

```bash
npm run pm2:start
npm run pm2:save
```

Windows ve Linux kurulum notları: `INSTALL_WINDOWS_VDS.md`, `INSTALL_VDS.md`.

`DISCORD_TOKEN` ve kanal, rol, kullanıcı ID'leri yalnızca `.env` içine yazılır. Repoya girmez.

## Komutlar

`/yardim`, `/kurulum`, `/turnuva-ara`, `/site-analiz`, `/riot-panel`, `/riot-kurulum`, `/riot-bagla`.

Moderasyon komutlarını yalnızca `MODERATOR_IDS` listesindeki hesaplar çalıştırır.

## Lisans

MIT. Metin `LICENSE` dosyasında.

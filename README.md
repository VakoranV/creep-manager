# CREEP Manager Bot

Discord icin slash komutlu moderasyon botu. Bot belirlenen ses kanalinda surekli kalir, admin log tutar, sadece izin verilen Discord kullanici ID'leri tarafindan kullanilir ve temel anti-nuke / anti-spam korumasi yapar.

## Hizli Baslatma

```powershell
npm install
npm run doctor
npm start
```

## VDS Baslatma

Windows VDS icin en kolay yol:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; iwr https://raw.githubusercontent.com/VakoranV/creep-manager/main/setup-windows-vds.ps1 -OutFile setup-windows-vds.ps1; .\setup-windows-vds.ps1
```

Windows detayli rehber: `INSTALL_WINDOWS_VDS.md`

Linux VDS icin:

```bash
git clone https://github.com/VakoranV/creep-manager.git
cd creep-manager
npm install
cp .env.example .env
nano .env
npm run doctor
npm run check
npm run pm2:start
npm run pm2:save
pm2 startup
```

Linux detayli rehber: `INSTALL_VDS.md`

Windows VDS loglari:

```powershell
cd C:\creep-manager
npm run windows:logs
```

## .env

Gercek token sadece `.env` icinde durmali. `.env` GitHub'a atilmaz.

```env
DISCORD_TOKEN=BOT_TOKENINI_BURAYA_YAZ
VOICE_CHANNEL_ID=1482335863567290390
ADMIN_LOG_CHANNEL_ID=1504565309338812677
TOURNAMENT_CHANNEL_ID=1506265235701366804
VALORANT_LINK_CHANNEL_ID=1506370869335953549
MODERATOR_IDS=382572937187819523,1213669166922334228,905510931709165639
GUILD_ID=
```

## Yetkili Kullanicilar

Sadece `.env` icindeki `MODERATOR_IDS` listesinde olan kullanicilar botun moderasyon komutlarini calistirabilir:

- `382572937187819523`
- `1213669166922334228`
- `905510931709165639`

## Komutlar

- `/yardim`
- `/help`
- `/kurulum`
- `/turnuva-ara`
- `/site-analiz`
- `/riot-panel`
- `/riotpanel`
- `/riot-kurulum`
- `/riot-bagla`
- `/riotbagla`
- `/riot-rank`
- `/riotrank`
- `/riot-sil`
- `/riotsil`
- `/riot-guncelle`
- `/riotguncelle`
- `/riot-roller`
- `/riotroller`
- `/ban`
- `/unban`
- `/kick`
- `/timeout`
- `/timeout-kaldir`
- `/uyar`
- `/uyarilar`
- `/uyari-sil`
- `/temizle`
- `/kilitle`
- `/kilit-ac`
- `/slowmode`
- `/nick`
- `/rol-ver`
- `/rol-al`
- `/ses-at`
- `/ses-tasi`
- `/duyuru`
- `/bot-durum`
- `/ses-yenile`

## Ozellikler

- Ses kanalinda surekli kalma ve koparsa tekrar baglanma
- Slash komutlu tam moderasyon paneli
- Admin log kanalina islem kaydi
- Uyari sistemi ve kalici JSON kayit
- 1 dakikada 10 mesaj atan kullaniciya otomatik timeout
- 1 dakikada 5 ban veya 5 kick yapan hesaba otomatik koruma
- Kanal / rol silme gibi riskli islemlerde otomatik koruma
- VDS icin PM2 destegi
- Internet sitesi analiz sistemi
- Turkiye/online katilim sinyali olan turnuvalari otomatik bulup turnuva kanalina atma
- Riot ID baglama sistemi
- Valorant rankina gore otomatik rol verme
- Bagli hesaplarin rank rollerini surekli guncelleme

## Turnuva Takip

Bot varsayilan olarak su kanala turnuva firsatlarini atar:

```env
TOURNAMENT_CHANNEL_ID=1506265235701366804
```

Varsayilan kaynaklari degistirmek istersen `.env` icinde `TOURNAMENT_SOURCES` satirini `|` ile ayirarak yazabilirsin:

```env
TOURNAMENT_SOURCES=https://site1.com/|https://site2.com/
```

Tarama araligi:

```env
TOURNAMENT_CHECK_INTERVAL_MINUTES=360
```

Manuel arama icin Discord'da:

```text
/turnuva-ara
```

Tek bir siteyi analiz etmek icin:

```text
/site-analiz url:https://ornek-site.com
```

## Valorant Rank Rol Sistemi

Uyeler Riot hesabini su kanalda baglar:

```env
VALORANT_LINK_CHANNEL_ID=1506370869335953549
```

Kullanim:

```text
/riot-panel
/riotpanel
/riot-kurulum
/riot-bagla riot_id:Oyuncu#TR1
/riotbagla riot_id:Oyuncu#TR1
/riot-rank
/riot-sil
```

Slash komutlar Discord tarafinda gec gelirse metin fallback de var:

```text
!riotpanel
!riotbagla Oyuncu#TR1
```

`/riot-panel` komudu paneli sadece bir kere kurar. Panel mesaji zaten varsa yeni mesaj atmaz, mevcut mesaji gunceller.

Riot RSO keyleri gelene kadar gecici baglama komudu aciktir:

```text
/riot-bagla riot_id:Oyuncu#TR1
!riotbagla Oyuncu#TR1
```

Paneldeki `Riot ID ile bagla` butonu Riot key gerektirmez; Discord icinde form acar. Riot keyler geldikten sonra `Riot resmi giris` butonu da calisir. Uye butona basar, Riot'un resmi giris sayfasina gider ve giristen sonra bot rank rolunu otomatik verir.

Riot OAuth icin `.env` ayarlari:

```env
LINK_SERVER_PORT=3000
RIOT_RSO_CLIENT_ID=
RIOT_RSO_CLIENT_SECRET=
RIOT_RSO_REDIRECT_URI=http://SUNUCU_IP:3000/riot/callback
RIOT_ACCOUNT_REGION=europe
```

Riot Developer Portal'da redirect URI ayni olmalidir:

```text
http://SUNUCU_IP:3000/riot/callback
```

Windows VDS'te callback portunu ac:

```powershell
New-NetFirewallRule -DisplayName "CREEP Riot Callback 3000" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000
```

Bot ranki Riot girisiyle gelen PUUID ve HenrikDev Valorant API uzerinden okur, sonra sunucudaki rank ailesi rolunu verir:

- Radiant
- Immortal
- Yucelik
- Elmas
- Platin
- Altin
- Gumus
- Bronz
- Demir

Rol isimleri bu sekildeyse ID atmana gerek yok. Bot rol isimlerinden otomatik eslestirir. Rol isimleri farkliysa `.env` icine ID map yazabilirsin:

```env
VALORANT_RANK_ROLE_IDS=demir=ROL_ID|bronz=ROL_ID|gumus=ROL_ID|altin=ROL_ID|platin=ROL_ID|elmas=ROL_ID|yucelik=ROL_ID|immortal=ROL_ID|radiant=ROL_ID
```

Ranklar otomatik guncellenir:

```env
VALORANT_CHECK_INTERVAL_MINUTES=30
```

Yetkili komutlari:

```text
/riot-guncelle
/riot-roller
```

## Discord Izinleri

Botun rolunu Discord'da uyelerden ve yonetmek istedigin rollerden daha yukari koymalisin.

Gerekli izinler:

- Ban Members
- Kick Members
- Moderate Members
- Manage Messages
- Manage Roles
- Manage Channels
- View Audit Log
- View Channel
- Connect
- Speak

Ses kanalinda `Missing Access` hatasi alirsan botun rolune o kanalda `View Channel`, `Connect` ve gerekiyorsa `Speak` izni ver. Botu sunucuya `bot` ve `applications.commands` scope'lariyla eklediginden emin ol.

# CREEP Manager Bot - Windows VDS Kurulum

Bu kurulum senin verdigin Windows VDS icin uygundur. RDP portu acik oldugu icin en temiz yol VDS'e Uzak Masaustu ile girip PowerShell komutunu calistirmak.

## 1. VDS'e gir

Windows'ta `Win + R` yap:

```text
mstsc /v:45.147.47.211
```

Kullanici adi olarak VDS kullanicini gir. Sifreyi yazip masaustune gir.

## 2. PowerShell'i Administrator olarak ac

Baslat menusu -> PowerShell -> Run as Administrator.

## 3. Tek komutla kur

PowerShell'e bunu yapistir:

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; iwr https://raw.githubusercontent.com/VakoranV/creep-manager/main/setup-windows-vds.ps1 -OutFile setup-windows-vds.ps1; .\setup-windows-vds.ps1
```

Script senden Discord bot tokenini isteyecek. Tokeni yapistir.

Kurulum otomatik olarak:

- Node.js kurar
- Botu `C:\creep-manager` klasorune indirir
- `.env` olusturur
- Paketleri kurar
- Botu PM2 ile baslatir
- Windows acilisinda otomatik baslamasi icin Scheduled Task ekler

## 4. Loglara bak

```powershell
cd C:\creep-manager
npm run windows:logs
```

## Botu yeniden baslat

```powershell
cd C:\creep-manager
npm run windows:restart
```

## Botu durdur

```powershell
cd C:\creep-manager
npm run pm2:stop
```

## Guncelle

```powershell
Set-ExecutionPolicy Bypass -Scope Process -Force; iwr https://raw.githubusercontent.com/VakoranV/creep-manager/main/setup-windows-vds.ps1 -OutFile setup-windows-vds.ps1; .\setup-windows-vds.ps1
```

## Discord izinleri

Botun rolu sunucuda yukarida olmali. Ses kanalinda `View Channel`, `Connect`, gerekirse `Speak` izni ver. Moderasyon icin ban, kick, timeout, mesaj/rol/kanal yonetme ve audit log izinleri gerekli.

## Guvenlik

Kurulum bitince VDS sifresini ve Discord bot tokenini degistirmen en temiz yoldur. Sifre/token sohbet icinde paylasildigi icin uzun sure ayni kalmasin.

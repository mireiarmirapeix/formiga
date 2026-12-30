# Formiga

Personal finance tracker for Android. Built with React + TypeScript, packaged with Capacitor.

Current feature: **savings tracker**. An expenses tab is planned.

## Savings

- Accounts are tagged by bank and account/fund, with a currency and an optional joint flag (counts 50%).
- Log entries whenever you like. Enter any two of *invested*, *value*, *gain*; the third is derived. "Invested" is the cumulative amount put in.
- Overview shows current value, gain and a value-vs-invested chart, filterable by bank and account.
- Totals are converted to the base currency using manual rates (Settings).

## Data and sync

All data lives in one JSON file (`formiga.json`). In Settings, link a file via Android's file picker.
Choose a location inside a Google Drive or Dropbox folder so their app syncs it. A copy is also cached in the app.
Changes write to the file immediately; the file is read once on app start. Avoid editing on two devices at once: last write wins.

## Install (Android)

Download `formiga.apk` from the latest GitHub Release, open it on the phone and allow installing from unknown sources.
It is a debug-signed build, which is fine for personal use.

## Development

```
npm install
npm run dev        # browser, data in localStorage
npm test
npm run android:sync   # build web + copy into android/
```

Open `android/` in Android Studio to run on a device, or push a tag (`git tag v0.1.0 && git push --tags`)
and the GitHub Action attaches the APK to a release. Needs Node 22+ and JDK 21.

File access is implemented in `android/app/src/main/java/app/formiga/FileSyncPlugin.java`
(Storage Access Framework, so it works with any provider including Drive and Dropbox).

## Logo

`assets/ant-original.png` is the source. `python3 scripts/make_assets.py` (needs Pillow) rebuilds the transparent logo,
the web icon and the Android launcher/splash images.

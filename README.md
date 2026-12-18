# EuroDraw — Champions League Format Draw & Knockout App

A custom Swiss-format League Phase tournament draw app (36, 24, 16, or 12 teams) with 4 seeded pots, country protection, live animated draw stage, opponent matrix, matchday score tracking, live standings, and a paired Knockout Phase bracket (Play-offs, Round of 16, Quarter-finals, Semi-finals, and Final).

## Get It on Android

### Option 1: Download the Android `.apk` from GitHub
1. Push this repository to GitHub.
2. Open the **Actions** tab in your GitHub repository.
3. Click the latest **Build Android APK** workflow run (it runs automatically on push to `main`).
4. Under **Artifacts**, download **`EuroDraw-Android-APK`** and unzip it to get **`app-debug.apk`**.
5. Share `app-debug.apk` with friends — on Android they tap the file to install it. (Android may ask to allow installing apps from that browser/file manager.)

### Option 2: Install Directly from the Browser (Works Offline)
1. Open the app URL in **Chrome** on Android (or Safari on iPhone/iPad).
2. Tap **Install App** at the bottom of the screen, or open the browser menu and select **Install app** / **Add to Home screen**.
3. EuroDraw launches full-screen and saves all your teams, scores, and draws offline on your device.

## Local Development

```bash
npm install
npm run dev
```

To build the production web bundle:

```bash
npm run build
```

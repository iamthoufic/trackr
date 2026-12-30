# Trackr

Keep track of every job and internship you apply to, on one board.

**[Open the live site](https://trackr-board.vercel.app)**. Sign in to sync between devices, or use it without an account and keep everything in your browser.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/board-dark.png">
  <img src="docs/board.png" alt="The board view, with example applications in columns from Saved to Closed">
</picture>

## Features

- **Board:** drag applications through Saved, Applied, Assessment, Interview, Offer and Closed. Works with a mouse, touch or the keyboard.
- **Table:** sort by any column and change the stage in place.
- **Calendar:** see interviews, deadlines and the dates you applied.
- **Insights:** see your reply rate, how far applications get and which sources reply.
- **Follow-ups:** upcoming steps stay at the top, and applications with no reply for two weeks are flagged.
- **CSV import and export:** bring in an existing spreadsheet. Common column names and date formats are recognised.
- **Your choice of storage:** use it in the browser with no setup, or connect Firebase for accounts and sync.
- **Company logos:** found from the company's website, or upload your own.
- Search, type filter, light and dark themes, keyboard shortcuts and a phone layout.

| Table | Calendar |
|---|---|
| ![Table view](docs/table.png) | ![Calendar view](docs/calendar.png) |
| **Insights** | **Application form** |
| ![Insights view](docs/insights.png) | ![Application form](docs/form.png) |

All companies in the screenshots are made up.

## Run it yourself

You need [Node.js](https://nodejs.org) 22 or newer.

    git clone https://github.com/iamthoufic/trackr.git
    cd trackr
    npm install
    npm run dev

That's all you need. Without Firebase keys, everything is saved in your browser.

## Turn on accounts and sync

Optional. Each person signs in and sees only their own applications.

1. Create a project in the [Firebase console](https://console.firebase.google.com). The free Spark plan is enough to start.
2. **Authentication > Sign-in method:** enable Google and Email/Password.
3. **Firestore Database:** create a database in production mode, in a region near your users. The region can't be changed later.
4. **Project settings > Your apps:** add a Web app. Copy `.env.example` to `.env.local` and fill in the four values.
5. Publish the privacy rules. Until this is done, saving to an account is refused.

       npx firebase login
       npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID

6. **Authentication > Settings > Authorized domains:** add your site's address.

The four values are visible in the browser by design. [`firestore.rules`](firestore.rules) is what keeps each person's data private.

## Privacy

- Signed in: the database only lets you read or change your own applications. Tests check this on every change.
- Without an account: your applications stay in your browser.
- To find a logo, the browser asks Google's icon service for the company's web address, such as `acme.com`. Nothing else about the application is sent. Turn this off with **Find logos online** in the menu.
- People stay signed in until they've been away for 30 days. Unticking **Keep me signed in** signs them out when the tab closes, for shared computers.
- **Delete account** in the menu removes your applications and your account.
- Whoever runs a copy of this site can see its stored data in their Firebase console, as with any hosted app.

## Deploy

The app is a static site, so any static host works. `vercel.json` is included for [Vercel](https://vercel.com):

    vercel deploy --prod

For accounts, also add the four `VITE_FIREBASE_*` values to your host's environment variables, then deploy again.

## Android app

`android/` holds a small app that shows the site full screen through the phone's browser (a [Trusted Web Activity](https://developer.chrome.com/docs/android/trusted-web-activity)). It targets Android 17 and installs on Android 8 and newer, with an up-to-date browser such as Chrome. Website updates reach it without a new release.

Download it from [Releases](https://github.com/iamthoufic/trackr/releases/latest), or open `android/` in Android Studio to build it. [`android.yml`](.github/workflows/android.yml) also builds it on GitHub and tests it on emulators from Android 13 to 17. On a browser too old to run Trackr, it shows a message asking people to update.

To point it at your own copy of the site, change the address in `android/app/build.gradle.kts` and `res/values/strings.xml`, the `applicationId`, and the app name and key fingerprint in `public/.well-known/assetlinks.json`. If the fingerprint doesn't match the key that signed the app, it still works but shows an address bar.

## Tests

| Command | Checks |
|---|---|
| `npm test` | Stages, statistics, CSV import and export |
| `tests/android.mjs` | The Android app on an emulator. Runs on GitHub |
| `npm run test:rules` | Privacy rules, in a local emulator. Needs Java 21 or newer |

To try the account flow offline, run `npm run emulators` in one terminal and `npm run dev -- --mode emulator` in another.

## Built with

React, TypeScript, Vite, [dnd kit](https://dndkit.com) and Firebase. The font is Hanken Grotesk.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md). To report a security problem, see [SECURITY.md](SECURITY.md).

## License

[MIT](LICENSE)

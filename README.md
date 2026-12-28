# Trackr

Tracks job and internship applications: board, table, calendar and insights.
Each person signs in and sees only their own applications.

## Run it

    npm install
    npm run dev

Without Firebase keys it works straight away and saves to the browser only.

## Turn on accounts and sync

1. At https://console.firebase.google.com create a project. The free Spark plan is enough to start.
2. **Authentication > Sign-in method**: enable Google and Email/Password.
3. **Firestore Database**: create a database in production mode, in a region near your users. The region can't be changed later.
4. **Project settings > Your apps**: add a Web app. Copy `.env.example` to `.env.local` and fill in the four values.
5. Publish the privacy rules. Until this is done, signed-in saving is refused:

       npx firebase login
       npx firebase deploy --only firestore:rules --project YOUR_PROJECT_ID

6. Under **Authentication > Settings > Authorized domains**, add the site's address.
7. Add the same four values to the Vercel project's environment variables, then deploy again.

## Put it online

    vercel deploy --prod

The four values are visible in the browser by design. `firestore.rules` is what keeps data private,
so run `npm run test:rules` after changing it, or after adding a field in `src/model.ts`.

## Tests

- `npm test`: stages, statistics, CSV import and export
- `npm run test:rules`: privacy rules, in a local emulator (needs Java 21+; firebase-tools 16 needs 25)
- `npm run emulators` then `npm run dev -- --mode emulator`: the full account flow, offline

## Rename it

Change `APP_NAME` in `src/config.ts` and the title in `index.html`.

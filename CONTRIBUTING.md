# Contributing

Thanks for helping. For anything bigger than a small fix, please open an issue first so we can agree on the approach.

## Set up

    npm install
    npm run dev

You don't need Firebase for most changes.

## Before you open a pull request

    npm run build
    npm test

If you touched `firestore.rules` or the fields in `src/model.ts`, also run `npm run test:rules` (needs Java 21 or newer).

## Where things are

| Path | What it does |
|---|---|
| `src/model.ts` | Application fields, stages and dates |
| `src/store.ts` | Saving to the browser or to an account |
| `src/cloud.ts` | Everything that talks to Firebase |
| `src/csv.ts` | Import and export |
| `src/stats.ts` | Numbers behind Insights |
| `src/components/` | The views and the form |
| `firestore.rules` | Who can read and write what |

A new field on an application must be added to `src/model.ts` and to the list in `firestore.rules`. Otherwise saving to an account is refused.

Please keep `.env.local` and real people's application data out of commits, issues and screenshots.

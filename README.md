# CourseXQuiz

Interactive learning platform

## Import a course from JSON

Sign in as an admin and open **Create → Import JSON**. Copy the example on the page, then paste your JSON or select a `.json` file. Regular PDF-based course creation is unchanged.

- Provide `course.title`, `course.code`, and `course.description`, plus a `modules` array with at least one unit per module.
- Use a unique course code. You may also include `level` (difficulty), `schoolLevel` (for example, `100 Level`), `category`, and `rawText`.
- Use `course.schoolName` for the school, and either `course.authorName` for one author or `course.authorNames` for a list. The importer reuses matching names or creates missing records and stores their IDs internally. Omit these optional fields if they do not apply.
- A unit can include optional `audioScript` narration text for later audio or video production. Use `\n\n` for paragraph breaks inside JSON strings. Import saves the script but does not generate media.
- Each unit has a `questions` array (use `[]` for no questions). Choose `choice` with an `options` array and the correct option's text as `answer`, or `openText` with an answer and no options.
- Imports create pending courses without an image or PDF. The entire import succeeds or fails together. Limits: 1 MiB, 50 modules, 250 units, and 1,000 questions per course.

## Features

- 🚀 Server-side rendering
- ⚡️ Hot Module Replacement (HMR)
- 📦 Asset bundling and optimization
- 🔄 Data loading and mutations
- 🔒 TypeScript by default
- 🎉 TailwindCSS for styling
- 📖 [React Router docs](https://reactrouter.com/)

## Getting Started

### Installation

Install the dependencies:

```bash
npm install
```

### Development

Start the development server with HMR:

```bash
npm run dev
```

Your application will be available at `http://localhost:5173`.

## Building for Production

Create a production-targeted build without deploying:

```bash
npm run build:production
```

## Cloudflare staging

Staging uses the `coursexquiz-staging` Worker, its own D1 database and R2 bucket, and staging-only Workflows. It does not use the production domain or data.

1. Initialize the staging database: `npm run db:migrate:stage`.
2. Build the staging Worker: `npm run build:stage`.
3. Set a unique `JWT_SECRET` on the staging Worker with `wrangler secret put JWT_SECRET --config build/server/wrangler.json --name coursexquiz-staging`. Do not reuse the production secret.
4. Deploy the build: `npm run deploy:stage`.

Google sign-in and AI features require separate staging credentials if you want to test those integrations. Password sign-up and sign-in do not require them.

## Production release

Cloudflare Workers Builds normally releases production automatically from
`main` only. Verify changes in staging before merging; production preview
builds from other branches are disabled. The manual release is a fallback,
not an additional step after a successful Cloudflare release.

For a manual release, use a checkout on `main` with no staged or unstaged
tracked changes. Its commit must exactly match a fresh read of `origin/main`.
Make sure your `origin` is the official CourseXQuiz GitHub repository, then use
your normal Git and Cloudflare release credentials:

```sh
git switch main
git pull --ff-only origin main
npm ci
npm run deploy:production
```

`npm run deploy` is an alias for the same guarded release. The command builds
for production, rechecks the source, then deploys `prod-coursexquiz` using
`build/server/wrangler.json` with `--keep-vars`. It does not run migrations.

### Upload a version before activating it

Use the same production source rules when uploading a version without shifting
live traffic:

```sh
npm run check:production &&
  RELEASE_COMMIT="$(git rev-parse HEAD)" &&
  npm run build:production &&
  npm run check:production &&
  test "$(git rev-parse HEAD)" = "$RELEASE_COMMIT" &&
  npx --no-install wrangler versions upload --config build/server/wrangler.json --tag "$RELEASE_COMMIT"
```

Record the returned version ID, then verify the preview and required bindings
against the active production version. The pinned Wrangler does not expose
`--keep-vars` on `versions upload`; do not activate a version missing production
variables or bindings. The direct fallback above passes `--keep-vars`.

From the same checkout, confirm the local commit still matches current
`origin/main`, the version tag matches the full release commit, and the config
targets `prod-coursexquiz`:

```sh
npm run check:production &&
  test "$(git rev-parse HEAD)" = "$RELEASE_COMMIT" &&
  npx --no-install wrangler versions view "$VERSION_ID" --config build/server/wrangler.json
```

Only after those checks and release approval, activate the verified version:

```sh
npm run check:production &&
  test "$(git rev-parse HEAD)" = "$RELEASE_COMMIT" &&
  npx --no-install wrangler versions deploy "$VERSION_ID@100%" --config build/server/wrangler.json
```

If `main` advances before activation, rebuild and upload from the new current
`main`. Do not activate a version built from staging, a feature branch, or a
stale checkout. Verify the active deployment and run the live smoke checks
after release. Staging continues to use `npm run deploy:stage`.

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

## Course publication time

Apply `drizzle/0005_course_publication_time.sql` through the D1 migration
workflow before deploying a build that uses the new column. Apply it in
staging first, then to the production D1 database **before** merging the PR
that triggers a production deploy. The additive migration is compatible
with the preceding release.

The two course lists highlight up to five published courses, newest first.
For older courses, the migration recovers publication times from existing
publication notifications where available. Courses without a recorded
publication time are listed after those with one, newest creation first.
Normal edits do not change the recorded publication time.

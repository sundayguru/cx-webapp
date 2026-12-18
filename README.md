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

Create a production build:

```bash
npm run build
```

## Cloudflare staging

Staging uses the `coursexquiz-staging` Worker, its own D1 database and R2 bucket, and staging-only Workflows. It does not use the production domain or data.

1. Initialize the staging database: `npm run db:migrate:stage`.
2. Build the staging Worker: `npm run build:stage`.
3. Set a unique `JWT_SECRET` on the staging Worker with `wrangler secret put JWT_SECRET --config build/server/wrangler.json --name coursexquiz-staging`. Do not reuse the production secret.
4. Deploy the build: `npm run deploy:stage`.

Google sign-in and AI features require separate staging credentials if you want to test those integrations. Password sign-up and sign-in do not require them.

## Deployment

Deployment is done using the Wrangler CLI.

To build and deploy directly to production:

```sh
npm run deploy
```

To deploy a preview URL:

```sh
npx wrangler versions upload
```

You can then promote a version to production after verification or roll it out progressively.

```sh
npx wrangler versions deploy
```

## Styling

This template comes with [Tailwind CSS](https://tailwindcss.com/) already configured for a simple default starting experience. You can use whatever CSS framework you prefer.

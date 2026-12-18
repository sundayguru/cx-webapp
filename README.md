# CourseXQuiz

Interactive learning platform

## Import a course from JSON

Sign in as an admin and open **Create → Import JSON**. Copy the example on the page, then paste your JSON or select a `.json` file. Regular PDF-based course creation is unchanged.

- Provide `course.title`, `course.code`, and `course.description`, plus a `modules` array with at least one unit per module.
- Use a unique course code. You may also include `level`, `category`, `rawText`, and existing `schoolId` and `authorIds`.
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

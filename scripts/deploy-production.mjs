import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (args, env = process.env) =>
  execFileSync('git', args, {
    encoding: 'utf8',
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim();

const checkMain = () => {
  if (git(['branch', '--show-current']) !== 'main') {
    throw new Error(
      'Production releases require local main to be checked out.',
    );
  }
  if (
    git([
      'status',
      '--porcelain',
      '--untracked-files=no',
      '--ignore-submodules=none',
    ])
  ) {
    throw new Error('Production releases require no tracked changes.');
  }

  const head = git(['rev-parse', '--verify', 'HEAD']);
  let remoteMain;
  try {
    remoteMain = git(
      ['ls-remote', '--exit-code', 'origin', 'refs/heads/main'],
      {
        ...process.env,
        GIT_TERMINAL_PROMPT: '0',
      },
    ).split('\t')[0];
  } catch {
    throw new Error(
      'Cannot verify the current origin/main. Check your origin and Git credentials.',
    );
  }
  if (head !== remoteMain) {
    throw new Error('Local main must match the current origin/main exactly.');
  }

  return head;
};

const configPath = 'build/server/wrangler.json';

try {
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--check')) {
    throw new Error(
      'Use npm run deploy:production or npm run check:production.',
    );
  }

  const source = checkMain();
  console.log(`Verified main at ${source}.`);
  if (args[0] !== '--check') {
    const npm = process.env.npm_execpath;
    if (!npm) {
      throw new Error(
        'Start the production release with npm run deploy:production.',
      );
    }
    const env = { ...process.env, CLOUDFLARE_ENV: 'production' };
    execFileSync(process.execPath, [npm, 'run', 'build:production'], {
      env,
      stdio: 'inherit',
    });

    const config = JSON.parse(readFileSync(configPath, 'utf8'));
    if (config.name !== 'prod-coursexquiz') {
      throw new Error(
        'The generated configuration must target prod-coursexquiz.',
      );
    }
    if (checkMain() !== source) {
      throw new Error(
        'Main changed during the build. Start the release again.',
      );
    }

    execFileSync(
      'wrangler',
      ['deploy', '--config', configPath, '--keep-vars'],
      {
        env,
        stdio: 'inherit',
      },
    );
  }
} catch (error) {
  console.error(`Production release stopped: ${error.message}`);
  process.exitCode = 1;
}

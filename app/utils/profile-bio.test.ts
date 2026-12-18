import { expect, it } from 'vitest';
import { bioContainsLink } from './profile-bio.server';

it.each([
  'My site: https://example.com',
  'See WWW.Example.NET!',
  'Portfolio (my-site.co.uk/about).',
  'Café at café.fr.',
  'Look at (example。com).',
  '//short.example/learn',
  '[my portfolio](/portfolio)',
  '<a href="/about">About</a>',
  'mailto:hi@example.com',
  'Server at 192.0.2.10',
])('rejects links in bios: %s', (bio) => {
  expect(bioContainsLink(bio)).toBe(true);
});

it.each([
  '',
  'I like learning. Ask me about your course!',
  'Dr. Jane teaches Python and Node.',
  'I use Python 3.12.',
  'Ask me about the A.B. reading group.',
])('allows plain bio text: %s', (bio) => {
  expect(bioContainsLink(bio)).toBe(false);
});

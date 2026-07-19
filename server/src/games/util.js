import { readFileSync } from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const here = path.dirname(fileURLToPath(import.meta.url));

export function loadContent(file) {
  return JSON.parse(readFileSync(path.join(here, '../content', file), 'utf8'));
}

export function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export const normalize = (s) =>
  String(s).trim().toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

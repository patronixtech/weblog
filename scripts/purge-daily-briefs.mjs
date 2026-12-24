import { readdir, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const blogDir = path.join(__dirname, '..', 'src', 'pages', 'blog');

function formatDateParts(date, timeZone = 'America/Chicago') {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = formatter.formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export async function purgeOldBriefs(directory, today) {
  const date = new Date(`${today}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)
    || Number.isNaN(date.getTime())
    || date.toISOString().slice(0, 10) !== today) {
    throw new Error(`Invalid date: ${today}`);
  }

  date.setUTCDate(date.getUTCDate() - 7);
  const cutoff = date.toISOString().slice(0, 10);
  const entries = await readdir(directory, { withFileTypes: true });
  const staleBriefs = entries.filter((entry) => {
    const match = /^daily-tech-brief-(\d{4}-\d{2}-\d{2})\.md$/.exec(entry.name);
    return entry.isFile() && match && match[1] < cutoff;
  }).sort((left, right) => left.name.localeCompare(right.name));

  await Promise.all(staleBriefs.map((entry) => unlink(path.join(directory, entry.name))));
  return staleBriefs.map((entry) => entry.name);
}

async function main() {
  const today = formatDateParts(new Date());
  const removed = await purgeOldBriefs(blogDir, today);
  console.log(removed.length
    ? `Removed ${removed.length} expired daily brief(s): ${removed.join(', ')}`
    : 'No expired daily briefs to remove.');
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}

// Writes the SQL that brings the migrations up to date with the schema.
// Usage: npm run db:migration -- add_something
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const name = process.argv[2];
if (!name || !/^[a-z0-9_]+$/.test(name)) {
  console.error('Give the migration a name made of lowercase letters, numbers and underscores.');
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/\D/g, '').slice(0, 14);
const dir = path.join('prisma', 'migrations', `${stamp}_${name}`);
const draft = path.join('local-data', 'migration.sql');
mkdirSync('local-data', { recursive: true });

execFileSync(
  'npx',
  ['prisma', 'migrate', 'diff', '--from-migrations', 'prisma/migrations', '--to-schema', 'prisma/schema.prisma', '--script', '-o', draft],
  { stdio: 'inherit' },
);
const sql = readFileSync(draft, 'utf8');
rmSync(draft);

if (sql.includes('This is an empty migration')) {
  console.log('The migrations already match the schema.');
} else {
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, 'migration.sql'), sql);
  console.log(`Wrote ${dir}/migration.sql. Read it before committing.`);
}

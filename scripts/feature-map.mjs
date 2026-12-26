// Writes the index in FEATURES.md from the area files, and checks that the map still matches the code.
//   node scripts/feature-map.mjs          write the index
//   node scripts/feature-map.mjs --check  fail on a missing path, an unmapped folder or large file, or a stale index
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const read = (path) => readFileSync(join(root, path), 'utf8').replaceAll('\r\n', '\n');
const config = JSON.parse(readFileSync(join(here, 'feature-map.json'), 'utf8'));

const INDEX = 'FEATURES.md';
const START = '<!-- index:start -->';
const END = '<!-- index:end -->';
const REQUIRED = ['Reach', 'Start', 'Proof'];
const FIELDS = [...REQUIRED, 'Code', 'Data', 'Platform', 'Docs', 'Status'];
const STATUSES = ['partial', 'behind a flag', 'retired, code remains', 'unclear'];
const LARGE_FILE_LINES = 300;

const files = execFileSync(
  'git',
  ['ls-files', '-z', '--cached', '--others', '--exclude-standard'],
  {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 1 << 26,
  },
)
  .split('\0')
  .filter((path) => path && existsSync(join(root, path)));
const known = new Set(files.flatMap((file) => [file, ...parents(file)]));

function parents(file) {
  const parts = file.split('/');
  return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join('/'));
}

function parseFeature(section) {
  const [name, ...lines] = section.trim().split('\n');
  const feature = { name, summary: '', fields: {}, problems: [] };
  for (const line of lines.filter((text) => text.trim())) {
    const [, label, value] = line.match(/^- (\w+): (.+)$/u) ?? [];
    if (FIELDS.includes(label)) feature.fields[label] = value;
    else if (label || feature.summary)
      feature.problems.push(`unexpected line: ${line.slice(0, 80)}`);
    else feature.summary = line.trim();
  }
  if (!feature.summary) feature.problems.push('add one sentence that says what it does');
  for (const field of REQUIRED)
    if (!feature.fields[field]) feature.problems.push(`add a "- ${field}:" line`);
  const status = feature.fields.Status;
  if (status && !STATUSES.some((start) => status.startsWith(start)))
    feature.problems.push(`Status must start with one of: ${STATUSES.join(', ')}`);
  return feature;
}

const areas = files
  .filter((file) => file.startsWith(`${config.dir}/`) && file.endsWith('.md'))
  .sort()
  .map((file) => {
    const text = read(file);
    const [head, ...sections] = text.split(/^## /mu);
    return {
      file,
      text,
      title: head.match(/^# (.+)$/mu)?.[1] ?? file,
      features: sections.map(parseFeature),
    };
  });

const cell = (text = '') => text.replace(/(?<!\\)\|/gu, '\\|');

function index() {
  const tables = areas.map(({ file, title, features }) =>
    [
      `### [${title}](${file})`,
      '',
      '| Feature | What it does | Start in |',
      '| --- | --- | --- |',
      ...features.map(({ name, summary, fields }) => {
        const status = STATUSES.find((start) => fields.Status?.startsWith(start));
        return `| ${cell(name)}${status ? ` _(${status})_` : ''} | ${cell(summary)} | ${cell(fields.Start)} |`;
      }),
    ].join('\n'),
  );
  const page = read(INDEX);
  const [start, end] = [page.indexOf(START), page.indexOf(END)];
  if (start < 0 || end < start)
    throw new Error(`${INDEX}: keep the ${START} line, and the ${END} line after it`);
  const [before, after] = [page.slice(0, start), page.slice(end + END.length)];
  return `${before}${START}\n\n${tables.join('\n\n')}\n\n${END}${after}`;
}

/** Paths are written in backticks from the repository root. A path in another repository is not. */
function pathsIn(text) {
  const spans = [...text.matchAll(/`([^`\s]+)`/gu)].map(([, span]) => span.replace(/\/$/u, ''));
  return spans.filter((span) => config.roots.includes(span.split('/')[0]));
}

function problems() {
  const found = areas.flatMap(({ file, features }) =>
    features.flatMap(({ name, problems }) =>
      problems.map((problem) => `${file} "${name}": ${problem}`),
    ),
  );
  for (const { file, text } of [...areas, { file: INDEX, text: read(INDEX) }])
    for (const path of pathsIn(text))
      if (!known.has(path)) found.push(`${file}: no such path ${path}`);

  const mapped = new Set(areas.flatMap(({ text }) => pathsIn(text)));
  const skip = new RegExp(config.skip, 'u');
  const code = files.filter((file) => new RegExp(config.code, 'u').test(file) && !skip.test(file));
  const folders = new Set(code.map((file) => dirname(file)).filter((folder) => folder !== '.'));
  const isNamed = (path) =>
    mapped.has(path) ||
    parents(path).some((folder) => mapped.has(folder) && !config.tooBroad.includes(folder));
  for (const folder of folders)
    if (!isNamed(folder) && ![...mapped].some((path) => path.startsWith(`${folder}/`)))
      found.push(`${folder}: this folder is in no feature`);
  for (const file of code)
    if (!isNamed(file) && read(file).replace(/\n$/u, '').split('\n').length > LARGE_FILE_LINES)
      found.push(`${file}: over ${LARGE_FILE_LINES} lines and in no feature`);
  if (index() !== read(INDEX)) found.push(`${INDEX}: run node scripts/feature-map.mjs`);
  return found;
}

if (process.argv.includes('--check')) {
  const found = problems();
  console.log(
    found.length
      ? found.join('\n')
      : `${areas.flatMap((area) => area.features).length} features match the code`,
  );
  process.exitCode = found.length ? 1 : 0;
} else {
  writeFileSync(join(root, INDEX), index());
}

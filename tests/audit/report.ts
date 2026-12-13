/* Turns the two measurement files into one readable baseline report. */
import { readFile, writeFile } from 'node:fs/promises';

const read = async <T>(name: string): Promise<T> =>
  JSON.parse(await readFile(new URL(`../baseline/${name}`, import.meta.url), 'utf8')) as T;

interface LH {
  form: string;
  page: string;
  scores: Record<string, number>;
  metrics: Record<string, number>;
  totalKb: number;
  requests: number;
  failed: { id: string; title: string; score: number }[];
}
interface Dev {
  device: string;
  page: string;
  lcpMs: number | null;
  cls: number;
  longTasks: number;
  longTaskMs: number;
  transferKb: number;
  overflowX: boolean;
  smallTargets: number;
  errors: string[];
}

const lh = await read<LH[]>('lighthouse.json');
const dev = await read<Dev[]>('devices.json');
const lines: string[] = ['# Baseline measurements', '', 'Lab numbers from the built site, fonts blocked, software rendering. Compare against later runs, not against the field.', ''];

lines.push('## Lighthouse', '', '| Form | Page | Perf | A11y | Best practice | SEO | FCP ms | LCP ms | TBT ms | CLS | Weight kB |', '|---|---|---|---|---|---|---|---|---|---|---|');
for (const r of lh) {
  const s = r.scores;
  lines.push(`| ${r.form} | ${r.page} | ${s.performance} | ${s.accessibility} | ${s['best-practices']} | ${s.seo} | ${r.metrics.fcpMs} | ${r.metrics.lcpMs} | ${r.metrics.tbtMs} | ${r.metrics.cls} | ${r.totalKb} |`);
}

lines.push('', '## What Lighthouse flags', '');
for (const r of lh.filter(x => x.form === 'mobile')) lines.push(`- ${r.page}: ${r.failed.map(f => `${f.id} (${f.score})`).join(', ') || 'nothing below 0.9'}`);

const byDevice = new Map<string, Dev[]>();
for (const r of dev) byDevice.set(r.device, [...(byDevice.get(r.device) ?? []), r]);
lines.push('', '## Device matrix (all pages per device)', '', '| Device | Worst LCP ms | Worst CLS | Long tasks | Heaviest page kB | Pages with sideways scroll | Targets under 24px | Pages with errors |', '|---|---|---|---|---|---|---|---|');
for (const [name, rows] of byDevice) {
  const max = (f: (r: Dev) => number) => Math.max(...rows.map(f));
  lines.push(
    `| ${name} | ${max(r => r.lcpMs ?? 0)} | ${max(r => r.cls)} | ${rows.reduce((n, r) => n + r.longTasks, 0)} | ${max(r => r.transferKb)} | ${rows.filter(r => r.overflowX).length} | ${rows.reduce((n, r) => n + r.smallTargets, 0)} | ${rows.filter(r => r.errors.length).length} |`,
  );
}
await writeFile(new URL('../baseline/REPORT.md', import.meta.url), lines.join('\n') + '\n');
console.log(lines.join('\n'));

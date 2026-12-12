import type { CheckResult, LinkRecord } from './linkcheck.ts';

export function formatText(result: CheckResult): string {
  const lines = result.records
    .filter((record) => record.status === 'missing' || record.status === 'invalid')
    .map((record) => `${record.source}:${record.line}: ${record.target} (${record.reason ?? record.status})`);
  lines.push(`${result.files} files, ${result.records.length} links, ${result.missing} missing`);
  return `${lines.join('\n')}\n`;
}

export function formatJsonl(result: CheckResult): string {
  const lines = result.records.map((record: LinkRecord) => JSON.stringify(record));
  return lines.length > 0 ? `${lines.join('\n')}\n` : '';
}

import { readFile, readdir, stat } from 'node:fs/promises';
import path from 'node:path';

export type LinkStatus = 'ok' | 'missing' | 'ignored' | 'invalid';

export interface LinkRecord {
  source: string;
  line: number;
  target: string;
  resolved: string | null;
  status: LinkStatus;
  reason?: string;
}

export interface CheckOptions {
  ignorePrefixes?: string[];
  extensions?: string[];
}

export interface CheckResult {
  files: number;
  records: LinkRecord[];
  missing: number;
}

const DEFAULT_EXTENSIONS = ['.md', '.markdown'];
const DEFAULT_IGNORE_PREFIXES = ['http', 'https', 'mailto'];

export function extractLinks(markdown: string): Array<{ target: string; line: number }> {
  const links: Array<{ target: string; line: number }> = [];
  let fenced = false;
  const lines = markdown.split(/\r?\n/);
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index] ?? '';
    if (/^\s*(```|~~~)/.test(line)) {
      fenced = !fenced;
      continue;
    }
    if (fenced) continue;
    const pattern = /!?\[[^\]]*\]\(([^)\s]+)\)/g;
    let match: RegExpExecArray | null;
    while ((match = pattern.exec(line)) !== null) {
      links.push({ target: match[1] ?? '', line: index + 1 });
    }
  }
  return links;
}

export function targetPath(target: string): string | null {
  const trimmed = target.trim();
  if (!trimmed || trimmed.startsWith('#') || trimmed.startsWith('/')) return null;
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(trimmed)) return null;
  const fragmentless = trimmed.split('#', 1)[0] ?? '';
  const queryless = fragmentless.split('?', 1)[0] ?? '';
  if (!queryless) return null;
  return decodeURIComponent(queryless);
}

async function walk(directory: string, allowed: Set<string>): Promise<string[]> {
  const entries = await readdir(directory, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const full = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      files.push(...await walk(full, allowed));
    } else if (entry.isFile() && allowed.has(path.extname(entry.name).toLowerCase())) {
      files.push(full);
    }
  }
  return files;
}

async function collectMarkdownFiles(inputs: string[], extensions: string[]): Promise<string[]> {
  const allowed = new Set(extensions.map((extension) => extension.toLowerCase()));
  const files: string[] = [];
  for (const input of inputs) {
    const info = await stat(input);
    if (info.isDirectory()) {
      files.push(...await walk(input, allowed));
    } else if (info.isFile() && allowed.has(path.extname(input).toLowerCase())) {
      files.push(input);
    }
  }
  return files.sort();
}

async function classifyLink(source: string, target: string, line: number, options: CheckOptions): Promise<LinkRecord> {
  const prefixes = options.ignorePrefixes ?? DEFAULT_IGNORE_PREFIXES;
  const lower = target.toLowerCase();
  if (target.startsWith('#')) {
    return { source, line, target, resolved: null, status: 'ignored', reason: 'anchor' };
  }
  if (target.startsWith('//') || target.startsWith('/')) {
    return { source, line, target, resolved: null, status: 'ignored', reason: 'absolute path' };
  }
  if (/^[A-Za-z][A-Za-z0-9+.-]*:/.test(target)) {
    return { source, line, target, resolved: null, status: 'ignored', reason: 'external link' };
  }
  if (prefixes.some((prefix) => lower.startsWith(prefix.toLowerCase()))) {
    return { source, line, target, resolved: null, status: 'ignored', reason: 'ignored prefix' };
  }
  let relative: string;
  try {
    relative = targetPath(target) ?? '';
  } catch {
    return { source, line, target, resolved: null, status: 'invalid', reason: 'invalid percent-encoding' };
  }
  if (!relative) {
    return { source, line, target, resolved: null, status: 'ignored', reason: 'empty target' };
  }
  const resolved = path.resolve(path.dirname(source), relative);
  try {
    const info = await stat(resolved);
    if (info.isFile() || info.isDirectory()) {
      return { source, line, target, resolved, status: 'ok' };
    }
    return { source, line, target, resolved, status: 'invalid', reason: 'unsupported target' };
  } catch {
    return { source, line, target, resolved, status: 'missing', reason: 'missing target' };
  }
}

export async function checkMarkdownFile(file: string, options: CheckOptions = {}): Promise<LinkRecord[]> {
  const markdown = await readFile(file, 'utf8');
  const records: LinkRecord[] = [];
  for (const link of extractLinks(markdown)) {
    records.push(await classifyLink(file, link.target, link.line, options));
  }
  return records;
}

export async function checkPaths(inputs: string[], options: CheckOptions = {}): Promise<CheckResult> {
  const extensions = options.extensions ?? DEFAULT_EXTENSIONS;
  const files = await collectMarkdownFiles(inputs, extensions);
  const records: LinkRecord[] = [];
  for (const file of files) {
    records.push(...await checkMarkdownFile(file, options));
  }
  return {
    files: files.length,
    records,
    missing: records.filter((record) => record.status === 'missing').length,
  };
}

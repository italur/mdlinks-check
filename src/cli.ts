#!/usr/bin/env node
import { pathToFileURL } from 'node:url';
import { checkPaths } from './linkcheck.ts';
import { formatJsonl, formatText } from './report.ts';

export interface CliOptions {
  paths: string[];
  ignore: string[];
  extensions: string[];
  jsonl: boolean;
  help: boolean;
}

const DEFAULT_EXTENSIONS = ['.md', '.markdown'];

export function usage(): string {
  return [
    'usage: mdlinks [paths...] [--ignore prefix] [--ext .md,.markdown] [--jsonl]',
    '',
    'Checks relative links in Markdown files. Paths default to the current directory.',
    'Exit codes: 0 clean, 1 missing targets, 2 usage or read error.',
  ].join('\n');
}

export function parseArgs(argv: string[]): CliOptions {
  const options: CliOptions = {
    paths: [],
    ignore: [],
    extensions: [...DEFAULT_EXTENSIONS],
    jsonl: false,
    help: false,
  };
  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index] ?? '';
    if (arg === '--help' || arg === '-h') {
      options.help = true;
    } else if (arg === '--jsonl') {
      options.jsonl = true;
    } else if (arg === '--ignore' || arg === '--ext') {
      const value = argv[index + 1];
      if (!value) throw new Error(`${arg} requires a value`);
      index += 1;
      const values = value.split(',').map((item) => item.trim()).filter(Boolean);
      if (arg === '--ignore') {
        options.ignore.push(...values);
      } else {
        options.extensions = values.map((item) => item.startsWith('.') ? item : `.${item}`);
      }
    } else if (arg.startsWith('-')) {
      throw new Error(`unknown flag: ${arg}`);
    } else {
      options.paths.push(arg);
    }
  }
  if (options.paths.length === 0) options.paths.push('.');
  return options;
}

export async function main(argv: string[] = process.argv.slice(2)): Promise<number> {
  let options: CliOptions;
  try {
    options = parseArgs(argv);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 2;
  }
  if (options.help) {
    console.log(usage());
    return 0;
  }
  try {
    const result = await checkPaths(options.paths, {
      ignorePrefixes: options.ignore,
      extensions: options.extensions,
    });
    const output = options.jsonl ? formatJsonl(result) : formatText(result);
    if (output) process.stdout.write(output);
    return result.missing > 0 ? 1 : 0;
  } catch (error) {
    console.error(`mdlinks: ${error instanceof Error ? error.message : String(error)}`);
    return 2;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().then((code) => {
    process.exitCode = code;
  });
}

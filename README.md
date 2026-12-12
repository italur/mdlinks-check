# mdlinks-check

`mdlinks-check` scans Markdown files for relative links, resolves each target from the source file, and reports missing or invalid paths. It is a small TypeScript CLI built on Node 22 built-ins; it does not fetch network resources.

## Quick start

Run against a documentation tree:

```sh
node --experimental-strip-types src/cli.ts docs --ignore http
```

Sample output:

```text
docs/guide.md:14: ../api.md (missing target)
docs/setup.md:6: ./images/flow.png (missing target)
2 files, 11 links, 2 missing
```

The command exits `0` when every checked relative link resolves and `1` when at least one target is missing.

## How it works

1. Paths are walked recursively; only `.md` and `.markdown` files are read.
2. Inline links are extracted while fenced code blocks are skipped.
3. Targets beginning with `#` are treated as local anchors. Absolute URLs and configured prefixes are ignored.
4. Each remaining target is resolved against the directory of its source file after removing a `#fragment` or `?query` suffix.
5. The resolved path is checked with `stat`; directories and files both count as valid targets.

## Options

| Flag | Default | Purpose |
| --- | --- | --- |
| `--ignore <prefix>` | `http,https,mailto` | Ignore targets with this prefix; repeat or comma-separate values. |
| `--ext <list>` | `.md,.markdown` | Comma-separated Markdown extensions to inspect. |
| `--jsonl` | off | Emit one JSON object per link instead of the text summary. |
| `--help` | off | Print usage information. |

Exit codes: `0` clean, `1` missing targets, `2` usage or read error.

## JSONL output

`--jsonl` writes a stream suitable for `jq` or a CI log collector:

```sh
node --experimental-strip-types src/cli.ts docs --jsonl | jq -c 'select(.status == "missing")'
```

Each line contains `source`, `line`, `target`, `resolved`, `status`, and an optional `reason`.

## Development

Clone the repository and run the test suite with Node 22:

```sh
git clone https://github.com/italur/mdlinks-check
cd mdlinks-check
node --experimental-strip-types --test tests/*.test.ts
```

The project uses no npm dependencies. `npm run check` performs syntax checks with Node's type stripping enabled.

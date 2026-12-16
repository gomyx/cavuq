# cavuq

Small TypeScript command for alias depth across YAML documents, written so the output can be committed and diffed.

cavuq - alias depth for YAML documents, in TypeScript


## Documentation

- [Usage guide](./USAGE.md): commands, flags and exit codes
- [Design notes](./DESIGN.md): scope and the decisions behind the output format
- [FAQ](./FAQ.md): common questions about alias depth
- [Changelog](./CHANGELOG.md): what changed in each release
- [Examples](./EXAMPLES.md): sample inputs and the reports they produce
- [Releases](https://github.com/gomyx/cavuq/releases) and [wiki](https://github.com/gomyx/cavuq/wiki)

## Running it

```sh
npx cavuq sample.yaml
```

From code:

```ts
import { run } from "./index";

process.exitCode = run(["--write", "sample.yaml"]);
```

Exit codes: 0 clean, 1 findings, 2 unreadable input.

## Motivation

The short version: the Norway problem: unquoted NO, off and y become booleans under YAML 1.1. Also, anchors and aliases can expand exponentially (the billion laughs pattern).

## Getting it

```sh
npm install github:gomyx/cavuq
```

Single file, standard library only. Works on Node 20 or newer.

## What it catches

- Tabs are not allowed for indentation, only spaces.
- YAML 1.1 and 1.2 disagree on octal literals and boolean spellings.
- Merge keys (<<) are a 1.1 extension that some 1.2 parsers drop.

## Flags

| Option | Effect |
|---|---|
| `--limit N` | inspect at most N documents |
| `--fail-fast` | stop at the first finding |
| `-` | read from stdin |

## Known gaps

Only the common dialects are covered; exotic ones are reported as unknown.

## Questions

**Will it modify my YAML documents?**
No. `--write` creates a separate file and leaves the original alone.

**Why one file?**
So it can be vendored into a repo and reviewed in a few minutes.

**Does it work in pipelines?**
That is the main use. Check the exit code, or parse the ndjson.


## Helping out

Bug reports with a tiny reproducing document get fixed first.

## Notes on YAML documents

The Norway problem: unquoted NO, off and y become booleans under YAML 1.1. Anchors and aliases can expand exponentially (the billion laughs pattern). Tabs are not allowed for indentation, only spaces. YAML 1.1 and 1.2 disagree on octal literals and boolean spellings. Merge keys (<<) are a 1.1 extension that some 1.2 parsers drop. A document can hold several streams separated by ---.

## Sample output

```
cavuq [note] document #1: the Norway problem: unquoted NO, off and y become booleans u
cavuq [pass] document #2: anchors and aliases can expand exponentially (the billion la
cavuq [repair] document #3: tabs are not allowed for indentation, only spaces
cavuq [pass] document #4: YAML 1.1 and 1.2 disagree on octal literals and boolean spel
cavuq [pass] document #5: merge keys (<<) are a 1.1 extension that some 1.2 parsers dr
cavuq [pass] document #6: a document can hold several streams separated by ---
cavuq [note] document #7: the Norway problem: unquoted NO, off and y become booleans u
```

## Tests

Each rule has a fixture under tests/ and an expected report; the runner diffs them exactly. A fixed bug gets a new fixture.

## Choices made

Strict by default, with flags to loosen. Output is ordered and reproducible. Ambiguity is reported, never guessed.

## History

- v0.1.0: initial tagged release.

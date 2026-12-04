/**
 * Vocabulary contract (issue #177): TalkControl knows no downstream theme, so
 * no tracked file may name one. The check reads `git ls-files`, so it needs no
 * build and never looks at untracked or ignored files.
 */
import { describe, expect, it } from 'vitest';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const FORBIDDEN = /school|institute|sfeir-school/i;

/**
 * Short on purpose: every entry needs a written reason. A path ending with
 * `/` excludes a directory.
 */
const EXCEPTIONS: Record<string, string> = {
    LICENSE: 'Apache 2.0 text: "institute patent litigation"',
    'package-lock.json': 'generated; third-party package names and URLs',
    'AGENTS.md': 'states the vocabulary rule, so it has to name the words',
    'docs/epics/': 'epic files record this very rule and its decisions',
    'e2e/prototypes.spec.ts':
        'older guard of the same rule, scoped to the prototype pages',
    'tests/contract/agnostic-vocabulary.contract.ts':
        'this file defines the forbidden words',
};

function matchesEntry(file: string, entry: string): boolean {
    return entry.endsWith('/') ? file.startsWith(entry) : file === entry;
}

function isExcepted(file: string): boolean {
    return Object.keys(EXCEPTIONS).some((entry) => matchesEntry(file, entry));
}

function trackedFiles(): string[] {
    return execFileSync('git', ['ls-files', '-z'], {
        cwd: ROOT,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
    })
        .split('\0')
        .filter(Boolean)
        .filter((file) => fs.existsSync(path.join(ROOT, file)));
}

function isBinary(content: Buffer): boolean {
    return content.subarray(0, 8000).includes(0);
}

describe('agnostic vocabulary', () => {
    it('no tracked file names a downstream theme', () => {
        const offenders: string[] = [];
        for (const file of trackedFiles()) {
            if (isExcepted(file)) continue;
            const content = fs.readFileSync(path.join(ROOT, file));
            if (isBinary(content)) continue;
            content
                .toString('utf8')
                .split('\n')
                .forEach((line, index) => {
                    if (FORBIDDEN.test(line)) {
                        offenders.push(`${file}:${index + 1}`);
                    }
                });
        }
        expect(
            offenders,
            'Say "light deck", "dark deck" or "custom theme" instead'
        ).toEqual([]);
    });

    it('every exception exists and carries a reason', () => {
        const tracked = trackedFiles();
        for (const [entry, reason] of Object.entries(EXCEPTIONS)) {
            expect(reason.length, entry).toBeGreaterThan(0);
            expect(
                tracked.some((file) => matchesEntry(file, entry)),
                `${entry} is not tracked: remove the exception`
            ).toBe(true);
        }
    });
});

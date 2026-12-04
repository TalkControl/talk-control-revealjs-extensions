/**
 * Contract of the CSS cascade layers of `dist/talk-control-revealjs-theme.css`
 * (#35), checked AFTER `npm run build`.
 *
 * The whole stylesheet lives in `@layer tc` (sub-layers `reveal`, `highlight`,
 * `theme`), and `tc-override` is declared after it, empty, for the consumer.
 * Any unlayered rule of a consumer then wins over the library, whatever its
 * specificity. The CSS is read with postcss, never with a regex.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import postcss, { type AtRule, type ChildNode, type Root } from 'postcss';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CSS_FILE = path.join(ROOT, 'dist', 'talk-control-revealjs-theme.css');

/** Root-level rules that a layer does not apply to (they are not styles). */
const OUTSIDE_LAYERS = new Set(['charset', 'font-face', 'property']);

const names = (params: string): string[] =>
    params.split(',').map((name) => name.trim());

/** Layer names in the order the cascade sees them (first appearance). */
function layerOrder(root: Root): string[] {
    const order: string[] = [];
    const add = (name: string) => {
        if (!order.includes(name)) order.push(name);
    };
    const walk = (nodes: ChildNode[], prefix: string) => {
        for (const node of nodes) {
            if (node.type !== 'atrule' || node.name !== 'layer') continue;
            if (!node.nodes) {
                names(node.params).forEach((name) => add(prefix + name));
                continue;
            }
            const name = prefix + node.params.trim();
            add(name);
            walk(node.nodes, `${name}.`);
        }
    };
    walk(root.nodes, '');
    return order;
}

/** The blocks of a layer, nested ones included (`tc.theme` = `theme` in `tc`). */
function layerBlocks(root: Root, wanted: string): AtRule[] {
    const found: AtRule[] = [];
    const walk = (nodes: ChildNode[], prefix: string) => {
        for (const node of nodes) {
            if (node.type !== 'atrule' || node.name !== 'layer' || !node.nodes)
                continue;
            const name = prefix + node.params.trim();
            if (name === wanted) found.push(node);
            walk(node.nodes, `${name}.`);
        }
    };
    walk(root.nodes, '');
    return found;
}

describe('dist CSS layers contract', () => {
    let root: Root;

    beforeAll(() => {
        root = postcss.parse(fs.readFileSync(CSS_FILE, 'utf8'));
    });

    it('declares the whole layer order before any style', () => {
        // The minifier may split or nest the declaration (`@layer tc{@layer
        // reveal,…;}@layer tc-override;`): what counts is the order it sets.
        const isDeclaration = (node: ChildNode): boolean =>
            node.type === 'atrule' &&
            node.name === 'layer' &&
            (!node.nodes || node.nodes.every(isDeclaration));
        const body = root.nodes.filter(
            (node) =>
                !(node.type === 'atrule' && node.name === 'charset') &&
                node.type !== 'comment'
        );
        const leading = body.slice(
            0,
            Math.max(
                0,
                body.findIndex((node) => !isDeclaration(node))
            )
        );
        expect(leading.length).toBeGreaterThan(0);
        expect(layerOrder(postcss.root({ nodes: leading }))).toEqual(
            layerOrder(root)
        );
    });

    it('orders the layers: guards, reveal, highlight.js, the theme, then the consumer', () => {
        expect(layerOrder(root)).toEqual([
            'tc',
            'tc.guards',
            'tc.reveal',
            'tc.highlight',
            'tc.theme',
            'tc-override',
        ]);
    });

    it('puts every style of the library in a layer', () => {
        const outside = root.nodes
            .filter((node) => {
                if (node.type === 'comment') return false;
                if (node.type !== 'atrule') return true;
                return node.name !== 'layer' && !OUTSIDE_LAYERS.has(node.name);
            })
            .map((node) =>
                node.type === 'rule'
                    ? node.selector
                    : `@${(node as AtRule).name}`
            );
        expect(outside).toEqual([]);
    });

    it('leaves `tc-override` empty: it belongs to the consumer', () => {
        expect(layerBlocks(root, 'tc-override')).toEqual([]);
    });

    it('fills every layer of the library', () => {
        for (const layer of [
            'tc.guards',
            'tc.reveal',
            'tc.highlight',
            'tc.theme',
        ]) {
            const blocks = layerBlocks(root, layer);
            expect(blocks.length, layer).toBeGreaterThan(0);
            let rules = 0;
            blocks.forEach((block) => block.walkRules(() => void rules++));
            expect(rules, layer).toBeGreaterThan(0);
        }
    });

    it('keeps the `!important` of the theme in `tc.guards`, plus the reduced-motion guard', () => {
        // For `!important` the cascade reverses the layers: `tc.guards`, before
        // `tc.reveal`, is the one that beats reveal.css's own `!important`
        // (print) and the inline `display` reveal.js sets on a slide. A
        // consumer's `!important` can not undo them. The reduced-motion guard
        // sets properties reveal.css never marks `!important`: it stays in
        // `tc.theme`.
        const inMedia = (node: ChildNode | undefined): boolean => {
            for (let p = node?.parent; p; p = p.parent) {
                if (
                    p.type === 'atrule' &&
                    (p as AtRule).name === 'media' &&
                    (p as AtRule).params.includes('prefers-reduced-motion')
                )
                    return true;
            }
            return false;
        };
        const offenders: string[] = [];
        layerBlocks(root, 'tc.theme').forEach((block) =>
            block.walkDecls((decl) => {
                if (!decl.important || inMedia(decl)) return;
                const rule = decl.parent;
                offenders.push(
                    `${rule && rule.type === 'rule' ? rule.selector : ''} { ${decl.prop} }`
                );
            })
        );
        expect(offenders).toEqual([]);
    });

    it('has `!important` in `tc.guards` only on `display`', () => {
        const props = new Set<string>();
        let count = 0;
        layerBlocks(root, 'tc.guards').forEach((block) =>
            block.walkDecls((decl) => {
                if (!decl.important) return;
                props.add(decl.prop);
                count++;
            })
        );
        expect(count).toBeGreaterThan(0);
        expect([...props]).toEqual(['display']);
    });
});

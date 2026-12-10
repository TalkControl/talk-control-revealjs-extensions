import {
    GROUP_LABELS,
    REVEAL_OPTION_TEXTS,
    UI_TEXTS,
    resolveUiLang,
} from '../addons/tc-reveal-options-texts';
import { LitElement, css, html, nothing } from 'lit';
import {
    REVEAL_OPTIONS_META,
    RevealOptionGroup,
    RevealOptionMeta,
    RevealOptions,
    isValidRevealOptionValue,
} from '../addons/tc-reveal-options-meta';
import { codeValue, isModified } from '../addons/tc-reveal-options-apply';
import { customElement, property, state } from 'lit/decorators.js';
import { live } from 'lit/directives/live.js';
import { matchingKeys } from '../addons/tc-reveal-options-search';
import { repeat } from 'lit/directives/repeat.js';

const GROUP_ORDER: RevealOptionGroup[] = [
    'navigation',
    'transitions',
    'display',
    'controls',
    'fragments',
    'media',
    'advanced',
];
/** Groups open on the first visit: the ones people come for. */
export const OPEN_GROUPS: RevealOptionGroup[] = ['navigation', 'transitions'];

type Values = Record<string, unknown>;

/**
 * The "Presentation" tab: one field per option of `REVEAL_OPTIONS_META`.
 * A pure view: the values come in through properties, every edit goes out as
 * an `option-changed` event, and the configurator owns the state and the
 * Apply button.
 */
@customElement('tc-presentation-element')
export class TcPresentationElement extends LitElement {
    /** Layers 1 to 3: the value the code gives, what "changed" is measured against. */
    @property({ attribute: false })
    base: RevealOptions = {};

    /** Values in the form (session over code); a missing key shows the code value. */
    @property({ attribute: false })
    values: Values = {};

    /** Options set by the URL: shown disabled, with their URL value. */
    @property({ attribute: false })
    lockedKeys: readonly string[] = [];
    @property({ attribute: false })
    lockedValues: Values = {};

    @property({ type: String })
    lang = '';

    /** Groups shown open; the defaults when `null`. Kept by the owner across tab changes. */
    @property({ attribute: false })
    openGroups: readonly RevealOptionGroup[] | null = null;

    /** The search field. Empty: every option is shown, the groups as the owner keeps them. */
    @state() private query = '';
    /** Escape emptied the field on keydown: its keyup must not close the dialog. */
    private swallowEscapeUp = false;

    private get texts() {
        return UI_TEXTS[resolveUiLang(this.lang)];
    }

    private currentValue(meta: RevealOptionMeta): unknown {
        if (this.lockedKeys.includes(meta.key)) {
            return meta.key in this.lockedValues
                ? this.lockedValues[meta.key]
                : codeValue(this.base, meta.key);
        }
        return meta.key in this.values
            ? this.values[meta.key]
            : codeValue(this.base, meta.key);
    }

    private errorText(meta: RevealOptionMeta, value: unknown): string {
        const t = this.texts;
        if (typeof value !== 'number' || !Number.isFinite(value)) {
            return t.errorNumber;
        }
        if (meta.integer && !Number.isInteger(value)) return t.errorInteger;
        const { min, max } = meta;
        const fill = (text: string) =>
            text.replace('{min}', String(min)).replace('{max}', String(max));
        if (min !== undefined && max !== undefined) return fill(t.errorRange);
        if (min !== undefined) return fill(t.errorMin);
        return max !== undefined ? fill(t.errorMax) : t.errorNumber;
    }

    /**
     * The one definition of "modified" (counter, badge, revert button): a
     * valid value, not locked by the URL, that differs from the code value.
     */
    private isModifiedField(meta: RevealOptionMeta): boolean {
        const value = this.currentValue(meta);
        return (
            !this.lockedKeys.includes(meta.key as string) &&
            isValidRevealOptionValue(meta.key, value) &&
            isModified(this.base, value, meta.key as string)
        );
    }

    private changedCount(): number {
        return REVEAL_OPTIONS_META.filter((meta) => this.isModifiedField(meta))
            .length;
    }

    /** Empties the search, so every field is on screen (the owner calls it before focusing a field). */
    clearSearch() {
        this.query = '';
    }

    private onSearchInput = (e: Event) => {
        this.query = (e.target as HTMLInputElement).value;
    };

    /**
     * Escape in the search field empties it first. The dialog closes on the
     * keyup of Escape, so a keydown that emptied the field also swallows the
     * matching keyup; an Escape on an empty field goes through and closes.
     */
    private onSearchKeydown = (e: KeyboardEvent) => {
        if (e.key !== 'Escape') return;
        // Escape cancels an IME composition: it must not empty the field
        if (e.isComposing || e.keyCode === 229) return;
        const input = e.target as HTMLInputElement;
        if (input.value === '' && this.query === '') return;
        e.preventDefault();
        e.stopPropagation();
        input.value = '';
        this.query = '';
        this.swallowEscapeUp = true;
    };

    private onSearchKeyup = (e: KeyboardEvent) => {
        if (e.key !== 'Escape' || !this.swallowEscapeUp) return;
        this.swallowEscapeUp = false;
        e.stopPropagation();
    };

    private revert(meta: RevealOptionMeta) {
        const key = meta.key as string;
        // focus first: the button is about to disappear with the modification
        this.renderRoot.querySelector<HTMLElement>(`#opt-${key}`)?.focus();
        this.dispatchEvent(
            new CustomEvent('option-changed', {
                detail: { key, value: codeValue(this.base, key) },
            })
        );
    }

    render() {
        const lang = resolveUiLang(this.lang);
        const t = this.texts;
        const searching = this.query.trim() !== '';
        const matches = new Set(matchingKeys(this.query));
        const count = matches.size;
        return html`
            <p class="intro">${t.intro}</p>
            <p class="legend">
                <span class="badge-reload" aria-hidden="true"
                    >${t.reloadBadge}</span
                >
                ${t.reloadHint}
            </p>
            <div class="search">
                <label for="search-options">${t.searchLabel}</label>
                <input
                    id="search-options"
                    type="search"
                    autocomplete="off"
                    placeholder="${t.searchPlaceholder}"
                    .value="${live(this.query)}"
                    @input="${this.onSearchInput}"
                    @keydown="${this.onSearchKeydown}"
                    @keyup="${this.onSearchKeyup}" />
                <p
                    class="search-status ${searching ? '' : 'empty'}"
                    role="status">
                    ${
                        !searching
                            ? ''
                            : count === 0
                              ? t.noResult
                              : `${count} ${count === 1 ? t.optionOne : t.optionMany}`
                    }
                </p>
            </div>
            <div class="toolbar">
                <p class="changed-count" role="status">
                    ${this.changedCount()} ${t.changed}
                </p>
                <button
                    id="resetSession"
                    type="button"
                    class="secondary"
                    title="${t.resetHint}"
                    @click="${() =>
                        this.dispatchEvent(new CustomEvent('reset-session'))}">
                    ${t.reset}
                </button>
            </div>
            ${repeat(
                GROUP_ORDER,
                (group) => group,
                (group) => {
                    const metas = REVEAL_OPTIONS_META.filter(
                        (m) =>
                            m.group === group &&
                            (!searching || matches.has(m.key as string))
                    );
                    if (metas.length === 0) return nothing;
                    // a search opens the groups that have a result; the owner's
                    // open state is left alone, so emptying the search restores it
                    const open =
                        searching ||
                        (this.openGroups ?? OPEN_GROUPS).includes(group);
                    return html`
                        <details
                            data-group="${group}"
                            ?open="${open}"
                            @toggle="${(e: Event) => {
                                if (this.query.trim() !== '') return;
                                this.dispatchEvent(
                                    new CustomEvent('group-toggled', {
                                        detail: {
                                            group,
                                            open: (
                                                e.target as HTMLDetailsElement
                                            ).open,
                                        },
                                    })
                                );
                            }}">
                            <summary>
                                ${GROUP_LABELS[lang][group]} (${metas.length})
                            </summary>
                            ${repeat(
                                metas,
                                (meta) => meta.key,
                                (meta) => this.renderField(meta)
                            )}
                        </details>
                    `;
                }
            )}
        `;
    }

    private renderField(meta: RevealOptionMeta) {
        const lang = resolveUiLang(this.lang);
        const t = this.texts;
        const text = REVEAL_OPTION_TEXTS[lang][meta.key] ?? {
            label: meta.key,
            description: '',
        };
        const key = meta.key as string;
        const locked = this.lockedKeys.includes(key);
        const value = this.currentValue(meta);
        const invalid = !locked && !isValidRevealOptionValue(key, value);
        const error = invalid ? this.errorText(meta, value) : '';
        const describedBy = [
            `desc-${key}`,
            locked ? `locked-${key}` : '',
            error ? `err-${key}` : '',
        ]
            .filter(Boolean)
            .join(' ');
        const codeLabel = String(codeValue(this.base, key));
        const modified = this.isModifiedField(meta);

        return html`
            <div class="field" data-option="${key}">
                <label for="opt-${key}">
                    ${text.label}
                    ${
                        meta.apply === 'reload'
                            ? html`<span class="badge-reload"
                                  ><span aria-hidden="true"
                                      >${t.reloadBadge}</span
                                  ><span class="sr-only">
                                      (${t.reloadHint})</span
                                  ></span
                              >`
                            : nothing
                    }
                </label>
                ${this.renderControl(meta, value, locked, describedBy, invalid)}
                ${
                    modified
                        ? html`<div class="state">
                              <span class="badge-modified"
                                  ><span aria-hidden="true">✎</span>
                                  ${t.modified}</span
                              >
                              <button
                                  type="button"
                                  id="revert-${key}"
                                  class="secondary revert-option"
                                  aria-label="${t.resetOptionBefore} ${text.label} ${t.resetOptionAfter}"
                                  @click="${() => this.revert(meta)}">
                                  <span aria-hidden="true">↺</span>
                                  ${t.resetOptionBefore}
                              </button>
                          </div>`
                        : nothing
                }
                <p id="desc-${key}" class="description">
                    ${text.description}
                    <span class="code-value"
                        >${t.defaultValue}: ${codeLabel}</span
                    >
                </p>
                ${
                    error
                        ? html`<p id="err-${key}" class="error">${error}</p>`
                        : nothing
                }
                ${
                    locked
                        ? html`<p id="locked-${key}" class="locked-note">
                              <span aria-hidden="true">🔒</span>
                              <strong>${t.lockedByUrl}</strong>
                              ${t.lockedHint}
                          </p>`
                        : nothing
                }
            </div>
        `;
    }

    private renderControl(
        meta: RevealOptionMeta,
        value: unknown,
        locked: boolean,
        describedBy: string,
        invalid: boolean
    ) {
        const key = meta.key as string;
        const emit = (next: unknown) =>
            this.dispatchEvent(
                new CustomEvent('option-changed', {
                    detail: { key, value: next },
                })
            );

        if (meta.control === 'switch') {
            return html`<input
                id="opt-${key}"
                type="checkbox"
                role="switch"
                .checked="${value === true}"
                ?disabled="${locked}"
                aria-describedby="${describedBy}"
                @change="${(e: Event) =>
                    emit((e.target as HTMLInputElement).checked)}" />`;
        }

        if (meta.control === 'select') {
            return html`<select
                id="opt-${key}"
                ?disabled="${locked}"
                aria-describedby="${describedBy}"
                @change="${(e: Event) =>
                    emit(JSON.parse((e.target as HTMLSelectElement).value))}">
                ${meta.values!.map(
                    (option) =>
                        html`<option
                            value="${JSON.stringify(option)}"
                            .selected="${live(option === value)}">
                            ${String(option)}
                        </option>`
                )}
            </select>`;
        }

        // number: an emptied field means `false` (autoSlide) or `null`
        // (defaultTiming), the "off" of the options that allow it.
        const shown =
            typeof value === 'number' && Number.isFinite(value)
                ? String(value)
                : '';
        return html`<input
            id="opt-${key}"
            type="number"
            min="${meta.min ?? nothing}"
            max="${meta.max ?? nothing}"
            step="${meta.step ?? nothing}"
            .value="${live(shown)}"
            ?disabled="${locked}"
            aria-invalid="${invalid ? 'true' : nothing}"
            aria-describedby="${describedBy}"
            @input="${(e: Event) => {
                const field = e.target as HTMLInputElement;
                // Half-typed text ("-", "e", letters) reads as '' with
                // badInput: invalid, never "turned off".
                if (field.validity?.badInput) return emit(Number.NaN);
                if (field.value === '') {
                    if (meta.allowFalse) return emit(false);
                    if (meta.allowNull) return emit(null);
                    return emit(Number.NaN);
                }
                emit(Number(field.value));
            }}" />`;
    }

    static styles = css`
        :host {
            display: block;
            font-family: var(--tc-ui-font-primary);
            color: #333;
        }
        .intro,
        .legend {
            margin: 0 0 8px;
            color: #555;
        }
        .toolbar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            margin-bottom: 16px;
        }
        .changed-count {
            margin: 0;
            font-weight: 600;
        }
        details {
            border: 1px solid #ddd;
            border-radius: 4px;
            margin-bottom: 12px;
            padding: 0 16px 8px;
        }
        summary {
            cursor: pointer;
            font-weight: 600;
            padding: 12px 0;
        }
        .field {
            display: grid;
            grid-template-columns: minmax(180px, 1fr) minmax(160px, 1fr);
            column-gap: 16px;
            align-items: center;
            padding: 8px 0;
            border-top: 1px solid #eee;
        }
        .field label {
            font-weight: 500;
        }
        .field select,
        .field input[type='number'] {
            font: inherit;
            padding: 4px 8px;
            max-width: 220px;
        }
        .field input[role='switch'] {
            width: 20px;
            height: 20px;
            justify-self: start;
        }
        .description,
        .locked-note {
            grid-column: 1 / -1;
            margin: 4px 0 0;
            font-size: 0.875rem;
            color: #555;
        }
        .code-value {
            display: inline-block;
            margin-left: 8px;
            font-style: italic;
        }
        .locked-note {
            color: #5c3d00;
        }
        .badge-reload {
            display: inline-block;
            margin-left: 6px;
            padding: 0 6px;
            border: 1px solid #5c3d00;
            border-radius: 3px;
            background: #fff3cd;
            color: #5c3d00;
            font-size: 0.75rem;
            font-weight: 700;
        }
        .legend .badge-reload {
            margin: 0 4px 0 0;
        }
        .search {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 4px 12px;
            margin-bottom: 8px;
        }
        .search label {
            font-weight: 600;
        }
        .search input[type='search'] {
            flex: 1 1 220px;
            min-width: 0;
            font: inherit;
            padding: 6px 8px;
        }
        .search-status {
            flex-basis: 100%;
            margin: 0;
            min-height: 1.4em;
            font-size: 0.875rem;
            color: #555;
        }
        /* nothing to announce: no gap, the live region stays in the DOM */
        .search-status.empty {
            min-height: 0;
        }
        .state {
            grid-column: 1 / -1;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            gap: 8px;
            margin-top: 4px;
        }
        .badge-modified {
            padding: 0 6px;
            border: 1px solid #174ea6;
            border-radius: 3px;
            background: #e8f0fe;
            color: #174ea6;
            font-size: 0.75rem;
            font-weight: 700;
        }
        .revert-option {
            padding: 2px 10px;
            font-size: 0.8125rem;
        }
        .error {
            grid-column: 1 / -1;
            margin: 4px 0 0;
            color: #b00020;
            font-size: 0.875rem;
            font-weight: 600;
        }
        input[aria-invalid='true'] {
            outline: 2px solid #b00020;
        }
        .sr-only {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip: rect(0 0 0 0);
            white-space: nowrap;
        }
        button.secondary {
            padding: 6px 14px;
            border: 1px solid #1967d2;
            border-radius: 4px;
            background: white;
            color: #1967d2;
            font-size: 14px;
            font-weight: 600;
            cursor: pointer;
        }
        *:focus-visible {
            outline: 2px solid var(--tc-ui-focus-color, #0066cc);
            outline-offset: 2px;
        }
    `;
}

declare global {
    interface HTMLElementTagNameMap {
        'tc-presentation-element': TcPresentationElement;
    }
}

import { LitElement, TemplateResult, css, html } from 'lit';
import {
    REVEAL_OPTIONS_META,
    RevealOptionGroup,
    RevealOptions,
    isValidRevealOptionValue,
} from '../addons/tc-reveal-options-meta.js';
import {
    clearRevealOptions,
    loadRevealOptions,
    saveRevealOptions,
} from '../utils/reveal-options-storage.js';
import { customElement, property, state } from 'lit/decorators.js';
import {
    effectiveValue,
    planRevealApply,
} from '../addons/tc-reveal-options-apply.js';
import { getFocusableElements, trapTabKey } from '../utils/focus-trap.js';
import { OPEN_GROUPS } from './tc-presentation-element.js';
import { SlideTreeEntry } from '../models.js';

type RevealValues = Record<string, unknown>;

/**
 * The tabs of the dialog. One table drives the markup, the keyboard (arrows,
 * Home, End, roving tabindex) and the typing of the selected tab.
 */
const TABS = [
    {
        id: 'talk-control',
        label: 'Talk Control',
        render: (host: TcConfiguratorElement) => host.renderTalkControlTab(),
    },
    {
        id: 'presentation',
        label: 'Presentation',
        render: (host: TcConfiguratorElement) => host.renderPresentationTab(),
    },
    {
        id: 'revealjs',
        label: 'RevealJS',
        render: (host: TcConfiguratorElement) => host.renderRevealjsTab(),
    },
] as const;

type TabId = (typeof TABS)[number]['id'];

@customElement('tc-configurator-element')
export class TcConfiguratorElement extends LitElement {
    static shadowRootOptions = {
        ...LitElement.shadowRootOptions,
        delegatesFocus: true,
    };

    @property({ type: Array })
    slides: SlideTreeEntry[] = [];

    @property({ type: String })
    theme: string = '';
    @property({ type: String })
    defaultTheme: string = '';

    @property({ type: String })
    type: string = '';
    @property({ type: String })
    defaultType: string = '';

    @property({ type: String })
    i18n: string = '';
    @property({ type: String })
    defaultI18n: string = '';

    /** Layers 1 to 3 of the reveal options: what the code gives, without the session. */
    @property({ attribute: false })
    revealBase: RevealOptions = {};

    /** Names of the query parameters of the URL: they lock the matching options. */
    @property({ attribute: false })
    revealUrlKeys: readonly string[] = [];

    /** The live reveal configuration, to show the value a locked option has. */
    @property({ attribute: false })
    getRevealConfig: () => RevealOptions = () => ({});

    /** Applies options to the running deck (`Reveal.configure`). */
    @property({ attribute: false })
    configureReveal: (options: RevealOptions) => void = () => {};

    /** Reloads the page; replaceable so tests do not navigate. */
    @property({ attribute: false })
    reload: () => void = () => window.location.reload();

    @state()
    private selectedTab: TabId = 'talk-control';
    @state() private isApplying = false;
    /** Session values saved when the dialog opened, then after each Apply. */
    private savedSession: RevealOptions = {};
    /** One value per editable reveal option, as shown in the form. */
    @state() private revealValues: RevealValues = {};
    /** Groups of the Presentation tab shown open, kept when the tab is left. */
    @state() private openGroups: RevealOptionGroup[] = [...OPEN_GROUPS];
    /** Talk Control tab edited: theme, language, type or slides need a reload. */
    private talkControlTouched = false;

    protected willUpdate(changed: Map<PropertyKey, unknown>) {
        if (changed.has('revealBase')) {
            this.savedSession = loadRevealOptions();
            this.revealValues = Object.fromEntries(
                REVEAL_OPTIONS_META.map(({ key }) => [
                    key,
                    effectiveValue(this.revealBase, this.savedSession, key),
                ])
            );
        }
    }

    private get lockedKeys(): string[] {
        return REVEAL_OPTIONS_META.map((meta) => meta.key as string).filter(
            (key) => this.revealUrlKeys.includes(key)
        );
    }

    render() {
        return html`
            <div
                class="ui-slide-selector-container"
                role="dialog"
                aria-modal="true"
                aria-labelledby="configurator-title"
                @keydown="${this.handleDialogKeydown}">
                <button
                    id="ui-slide-selector-close"
                    @click="${() => this.closeUI()}"
                    type="button"
                    aria-label="Close configurator">
                    <span aria-hidden="true">✖️</span>
                </button>
                <h1 id="configurator-title">Talk Control - Configurator</h1>
                <nav
                    class="tabs"
                    role="tablist"
                    aria-label="Configuration sections">
                    ${TABS.map(
                        (tab) => html`
                            <button
                                type="button"
                                role="tab"
                                aria-selected="${this.selectedTab === tab.id}"
                                aria-controls="${tab.id}-panel"
                                id="${tab.id}-tab"
                                tabindex="${
                                    this.selectedTab === tab.id ? 0 : -1
                                }"
                                @click="${() => this.selectTab(tab.id)}"
                                @keydown="${this.handleTabKeydown}"
                                class="tab-button ${
                                    this.selectedTab === tab.id ? 'active' : ''
                                }">
                                ${tab.label}
                            </button>
                        `
                    )}
                </nav>
                <!-- Firefox makes a scrolling container a tab stop of its own, which
                     the focus trap would not recognise: the panels are the tab stops. -->
                <div class="tab-content" tabindex="-1">
                    ${TABS.map(
                        (tab) => html`
                            <div
                                role="tabpanel"
                                tabindex="0"
                                id="${tab.id}-panel"
                                aria-labelledby="${tab.id}-tab"
                                ?hidden="${this.selectedTab !== tab.id}">
                                ${
                                    this.selectedTab === tab.id
                                        ? tab.render(this)
                                        : ''
                                }
                            </div>
                        `
                    )}
                </div>
                <button
                    id="applyChange"
                    type="button"
                    ?disabled="${this.isApplying}"
                    @click="${() => this.applyConfiguration()}"
                    aria-describedby="apply-description">
                    ${this.isApplying ? 'Applying...' : 'Apply Changes'}
                </button>
                <p id="apply-description" class="instructions">
                    Close this window by pressing 'Escape', clicking on cross or
                    validating the selection
                </p>
            </div>
        `;
    }

    renderTalkControlTab(): TemplateResult {
        return html`<tc-talk-control-element
            .slides="${this.slides}"
            .theme="${this.theme}"
            .defaultTheme="${this.defaultTheme}"
            .i18n="${this.i18n}"
            .defaultI18n="${this.defaultI18n}"
            .type="${this.type}"
            .defaultType="${this.defaultType}"
            @config-changed="${this.onConfigChanged}"
            @slides-changed="${this.markTalkControlTouched}">
        </tc-talk-control-element>`;
    }

    renderPresentationTab(): TemplateResult {
        const locked = this.lockedKeys;
        const config = this.getRevealConfig() as RevealValues;
        return html`<tc-presentation-element
            .base="${this.revealBase}"
            .values="${this.revealValues}"
            .lockedKeys="${locked}"
            .lockedValues="${Object.fromEntries(
                locked.map((key) => [key, config[key]])
            )}"
            .lang="${this.i18n || this.defaultI18n}"
            .openGroups="${this.openGroups}"
            @group-toggled="${this.onGroupToggled}"
            @option-changed="${this.onOptionChanged}"
            @reset-session="${this.resetSession}">
        </tc-presentation-element>`;
    }

    renderRevealjsTab(): TemplateResult {
        // The shortcuts depend on the navigation mode chosen in "Presentation"
        return html`<tc-revealjs-element
            .revealOptions="${{
                navigationMode: this.revealValues['navigationMode'],
            }}">
        </tc-revealjs-element>`;
    }

    selectTab(tab: TabId) {
        this.selectedTab = tab;

        this.updateComplete.then(() => {
            const selectedTabButton = this.shadowRoot?.querySelector(
                `#${tab}-tab`
            ) as HTMLElement;
            selectedTabButton?.focus();
        });
    }

    private handleTabKeydown(event: KeyboardEvent) {
        const ids = TABS.map((tab) => tab.id);
        const focusedTab = (event.currentTarget as HTMLElement).id.replace(
            /-tab$/,
            ''
        ) as TabId;
        const currentIndex = ids.indexOf(focusedTab);

        let target: number;
        switch (event.key) {
            case 'ArrowLeft':
            case 'ArrowUp':
                target = (currentIndex - 1 + ids.length) % ids.length;
                break;
            case 'ArrowRight':
            case 'ArrowDown':
                target = (currentIndex + 1) % ids.length;
                break;
            case 'Home':
                target = 0;
                break;
            case 'End':
                target = ids.length - 1;
                break;
            default:
                return;
        }
        event.preventDefault();
        this.selectTab(ids[target]);
    }

    /**
     * Focus trap: keeps Tab / Shift+Tab navigation inside the dialog so it
     * never escapes to the rest of the page, including across the shadow
     * roots of the nested `tc-talk-control-element` / `tc-revealjs-element`.
     */
    private handleDialogKeydown(event: KeyboardEvent) {
        if (!this.shadowRoot) return;
        trapTabKey(this.shadowRoot, event);
    }

    firstUpdated() {
        this.focusFirstElement();
    }

    /**
     * Moves initial focus into the dialog when it opens, so keyboard users
     * land inside the focus trap rather than on whatever was focused (or
     * the document body) before it appeared.
     */
    private focusFirstElement() {
        if (!this.shadowRoot) return;
        const [first] = getFocusableElements(this.shadowRoot);
        first?.focus();
    }

    private onConfigChanged = (e: CustomEvent) => {
        const { theme, i18n, type } = e.detail;
        this.talkControlTouched = true;

        this.theme = theme;
        this.i18n = i18n;
        this.type = type;
    };

    private onGroupToggled = (
        e: CustomEvent<{ group: RevealOptionGroup; open: boolean }>
    ) => {
        const { group, open } = e.detail;
        const others = this.openGroups.filter((g) => g !== group);
        this.openGroups = open ? [...others, group] : others;
    };

    /**
     * Brings the invalid fields of the Presentation tab into view: opens the
     * group of every one of them (not only the first), clears the search, and
     * focuses the first in reading order.
     */
    private async focusFirstInvalid(keys: string[]) {
        const groups = keys.map(
            (key) => REVEAL_OPTIONS_META.find((m) => m.key === key)!.group
        );
        this.openGroups = [...new Set([...this.openGroups, ...groups])];
        this.selectedTab = 'presentation';
        await this.updateComplete;
        const view = this.shadowRoot?.querySelector('tc-presentation-element');
        view?.clearSearch();
        await view?.updateComplete;
        view?.shadowRoot
            ?.querySelector<HTMLElement>('[aria-invalid="true"]')
            ?.focus();
    }

    private markTalkControlTouched = () => {
        this.talkControlTouched = true;
    };

    private onOptionChanged = (
        e: CustomEvent<{ key: string; value: unknown }>
    ) => {
        this.revealValues = {
            ...this.revealValues,
            [e.detail.key]: e.detail.value,
        };
    };

    /**
     * Reset: forget what this session changed, then reload so the page starts
     * again from what the code gives.
     */
    private resetSession = () => {
        clearRevealOptions();
        this.reload();
    };

    /**
     * Apply: saves the gaps with the code value in the session storage,
     * applies the changed `live` options with `Reveal.configure()`, and only
     * reloads when an option that needs it changed, or the Talk Control tab
     * was edited (theme, language, type, slides).
     */
    applyConfiguration() {
        if (this.isApplying) return;
        try {
            this.isApplying = true;

            // A value the form cannot accept blocks Apply: the errors are
            // already shown next to the fields, take the user to the first.
            const locked = new Set(this.lockedKeys);
            const invalid = REVEAL_OPTIONS_META.filter(
                ({ key }) =>
                    !locked.has(key) &&
                    !isValidRevealOptionValue(key, this.revealValues[key])
            ).map(({ key }) => key as string);
            if (invalid.length > 0) {
                void this.focusFirstInvalid(invalid);
                return;
            }
            const next: RevealValues = { ...this.revealValues };

            const plan = planRevealApply({
                base: this.revealBase,
                saved: this.savedSession,
                next,
                lockedKeys: locked,
            });

            if (Object.keys(plan.session).length > 0) {
                saveRevealOptions(plan.session, this.revealBase);
            } else {
                clearRevealOptions();
            }
            this.savedSession = plan.session;

            if (Object.keys(plan.live).length > 0) {
                this.configureReveal(plan.live);
            }

            if (plan.reload || this.talkControlTouched) {
                const newUrl = this.buildConfigurationUrl();
                // replaceState: an Apply is not a page to come back to.
                history.replaceState(
                    {
                        theme: this.theme,
                        language: this.i18n,
                        type: this.type,
                    },
                    '',
                    newUrl
                );
                this.reload();
            } else {
                this.closeUI();
            }
        } catch (error) {
            console.error('Error applying configuration:', error);
        } finally {
            this.isApplying = false;
        }
    }

    private buildConfigurationUrl(): string {
        // Start from the current query: it may carry reveal options
        // (`transition`, `show-notes`, `receiver`…) that win over the
        // session layer, and rebuilding it from scratch would lose them.
        const params = new URLSearchParams(window.location.search);

        const owned: [string, string][] = [
            ['data-theme', this.theme],
            ['data-lang', this.i18n],
            ['data-type', this.type],
        ];
        for (const [key, value] of owned) {
            if (value) params.set(key, value);
            else params.delete(key);
        }

        // Keep the hash: the reload must stay on the same slide.
        const queryString = params.toString();
        const hash = window.location.hash;
        return queryString
            ? `?${queryString}${hash}`
            : `${window.location.pathname}${hash}`;
    }

    closeUI() {
        this.dispatchEvent(new CustomEvent('close-ui', { bubbles: true }));
    }

    static styles = css`
        :host {
            --tc-ui-font-primary:
                -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen,
                Ubuntu, Cantarell, 'Open Sans', 'Helvetica Neue', sans-serif;
            --tc-ui-button-bg-color: #007acc;
            --tc-ui-button-text-color: white;
            --tc-ui-button-hover-bg-color: #005a9e;
            --tc-ui-button-active-bg-color: #004c87;
            --tc-ui-focus-color: #0066cc;
            --tc-ui-border-radius: 4px;
            --tc-ui-spacing-sm: 8px;
            --tc-ui-spacing-md: 16px;
            --tc-ui-spacing-lg: 24px;
            display: block;
            width: 100%;
            height: 100%;
        }

        .ui-slide-selector-container {
            position: relative;
            width: 100%;
            height: 100%;

            z-index: 100;

            font-family: var(--tc-ui-font-primary);
            display: grid;
            /* title, tabs, panels (the flexible row), Apply, instructions */
            grid-template-rows: auto auto minmax(8rem, 1fr) auto auto;
            /* zoom 200% or a phone: the dialog scrolls instead of squeezing the tab */
            overflow-y: auto;
            min-width: 0;
            padding: var(--tc-ui-spacing-lg);
            box-sizing: border-box;
            background: white;
            border-radius: var(--tc-ui-border-radius);
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);

            #ui-slide-selector-close {
                position: absolute;
                top: var(--tc-ui-spacing-md);
                right: var(--tc-ui-spacing-md);
                background: transparent;
                border: none;
                font-size: 1.5em;
                cursor: pointer;
                padding: var(--tc-ui-spacing-sm);
                border-radius: var(--tc-ui-border-radius);
                transition: background-color 0.2s ease;
                &:hover {
                    background-color: rgba(0, 0, 0, 0.1);
                }

                &:focus-visible {
                    outline: 2px solid var(--tc-ui-focus-color);
                    outline-offset: 2px;
                }
            }

            h1 {
                text-align: center;
                margin: var(--tc-ui-spacing-md);
                color: #333;
                font-size: 1.5rem;
            }

            .slide-selector {
                overflow-y: auto;
                max-height: 300px;
            }

            ul {
                list-style-type: none;
            }

            li {
                margin: 10px;
            }

            div.modes {
                align-self: center;
                text-align: center;
                padding: 20px;
            }

            button {
                padding: 8px 15px;
                cursor: pointer;
                background: var(--tc-ui-button-bg-color);
                color: var(--tc-ui-button-text-color);
                border: none;
                border-radius: 4px;
                font-size: 14px;
                transition: all 0.2s ease;
            }

            button:hover {
                background: var(--tc-ui-button-hover-bg-color);
            }

            button:active {
                background: var(--tc-ui-button-active-bg-color);
                transform: translateY(1px);
            }

            #applyChange {
                width: 180px;
                justify-self: center;
                margin: 20px auto;
                padding: 10px 20px;
            }

            span {
                text-align: center;
            }

            .tabs {
                display: flex;
                border-bottom: 2px solid #ddd;
                justify-content: center;
                gap: var(--tc-ui-spacing-sm);
            }

            .tab-button {
                padding: var(--tc-ui-spacing-md) var(--tc-ui-spacing-lg);
                border: 1px solid #ddd;
                border-bottom: none;
                border-radius: var(--tc-ui-border-radius)
                    var(--tc-ui-border-radius) 0 0;
                background-color: #f5f5f5;
                color: #666;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
                position: relative;
                top: 2px;
            }

            .tab-button.active,
            .tab-button:hover {
                background-color: #e9e9e9;
                color: #333;
                border-bottom: 2px solid #fff;
            }

            .tab-button.active {
                border-top: 3px solid #4285f4;
                padding-top: 8px;
            }

            .tab-button:focus-visible {
                outline: 2px solid var(--tc-ui-focus-color);
                outline-offset: -2px;
            }
            .tab-button[aria-selected='true'] {
                background-color: white;
                color: #333;
                border-bottom: 2px solid white;
                border-top: 3px solid #4285f4;
                font-weight: 600;
            }

            .tab-content {
                min-height: 8rem;
                overflow: auto;
                border: 1px solid #ddd;
                border-top: none;
                border-radius: 0 0 var(--tc-ui-border-radius)
                    var(--tc-ui-border-radius);
                background: white;
            }

            .tab-content > div[role='tabpanel'] {
                padding: var(--tc-ui-spacing-lg);
            }

            button {
                padding: var(--tc-ui-spacing-md) var(--tc-ui-spacing-lg);
                border: none;
                border-radius: var(--tc-ui-border-radius);
                font-size: 14px;
                font-weight: 500;
                cursor: pointer;
                transition: all 0.2s ease;
                background: var(--tc-ui-button-bg-color);
                color: var(--tc-ui-button-text-color);
            }

            button:hover:not(:disabled) {
                background: var(--tc-ui-button-hover-bg-color);
                transform: translateY(-1px);
            }

            button:active:not(:disabled) {
                background: var(--tc-ui-button-active-bg-color);
                transform: translateY(0);
            }

            button:disabled {
                opacity: 0.6;
                cursor: not-allowed;
                transform: none;
            }

            button:focus-visible {
                outline: 2px solid var(--tc-ui-focus-color);
                outline-offset: 2px;
            }

            #applyChange {
                justify-self: center;
                padding: var(--tc-ui-spacing-md) var(--tc-ui-spacing-lg);
                /* #1967d2 on white: 5.4:1 (WCAG AA needs 4.5:1 for this text) */
                background-color: #1967d2;
                color: white;
                font-weight: 600;
                box-shadow: 0 2px 8px rgba(25, 103, 210, 0.3);
                min-width: 180px;
            }

            #applyChange:hover:not(:disabled) {
                background-color: #185abc;
                box-shadow: 0 4px 12px rgba(25, 103, 210, 0.4);
            }

            .instructions {
                text-align: center;
                margin: 0;
                color: #666;
                font-size: 0.9rem;
                line-height: 1.4;
            }

            [hidden] {
                display: none !important;
            }

            .tab-content > div[role='tabpanel'] {
                animation: fadeIn 0.2s ease-in-out;
            }

            @keyframes fadeIn {
                from {
                    opacity: 0;
                    transform: translateY(8px);
                }
                to {
                    opacity: 1;
                    transform: translateY(0);
                }
            }

            *:focus-visible {
                outline: 2px solid var(--tc-ui-focus-color);
                outline-offset: 2px;
            }

            @media (max-height: 520px), (max-width: 480px) {
                padding: var(--tc-ui-spacing-sm);

                h1 {
                    margin: var(--tc-ui-spacing-sm);
                    font-size: 1.1rem;
                }

                .tab-content > div[role='tabpanel'] {
                    padding: var(--tc-ui-spacing-sm);
                }

                .tab-button {
                    padding: var(--tc-ui-spacing-sm) var(--tc-ui-spacing-md);
                }

                #applyChange {
                    margin: var(--tc-ui-spacing-sm) auto;
                }

                .instructions {
                    display: none;
                }
            }
        }
    `;
}

declare global {
    interface HTMLElementTagNameMap {
        'tc-configurator-element': TcConfiguratorElement;
    }
}

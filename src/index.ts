import './index.scss';

export * from './ui/tc-talk-control-element';
export * from './ui/tc-revealjs-element';
export * from './ui/tc-tree-slides-element';
export * from './ui/tc-configurator-element';

export * from './utils/helper';

export * from './models';

export * from './theme-initializer';

export { TC_REVEAL_DEFAULTS } from './addons/tc-reveal-options';
export type { RevealOptions } from './addons/tc-reveal-options';

export { default as Reveal } from 'reveal.js';
export type {
    RevealApi,
    RevealConfig,
    RevealPlugin,
    RevealPluginFactory,
} from 'reveal.js';

export { fontAwesomeIconPack } from './icons-config/font-awesome-pack';

export { featherIconPack } from './icons-config/feather-icons-pack';

export { materialSymbolsIconPack } from './icons-config/material-symbols-pack';
export type {
    MaterialSymbolsVariant,
    MaterialSymbolsPackOptions,
} from './icons-config/material-symbols-pack';

export type { TcMermaidOptions } from './addons/tc-mermaid';

export {
    TcVendorLoadError,
    loadVendorModule,
    loadVendorStylesheet,
    resolveVendorUrl,
    waitForFonts,
} from './utils/tc-vendor-loader';

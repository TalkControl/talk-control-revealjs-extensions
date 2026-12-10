import type { RevealOptionGroup } from './tc-reveal-options-meta';

/**
 * Texts of the "Presentation" tab. The configurator has no translation
 * mechanism (`tc-i18n` resolves Markdown paths for the slides), so this is
 * the smallest thing that works: one `{ en, fr }` dictionary, English as the
 * fallback. A unit test checks that every option of the table is described
 * in both languages.
 */
export type UiLang = 'en' | 'fr';

export interface OptionText {
    label: string;
    description: string;
}

/** `fr` and `fr-*` give French, every other language falls back on English. */
export function resolveUiLang(lang: string): UiLang {
    return /^fr([-_]|$)/i.test(lang) ? 'fr' : 'en';
}

export const GROUP_LABELS: Record<UiLang, Record<RevealOptionGroup, string>> = {
    en: {
        navigation: 'Navigation',
        transitions: 'Transitions',
        display: 'Display',
        controls: 'Controls',
        fragments: 'Fragments',
        media: 'Media',
        advanced: 'Advanced',
    },
    fr: {
        navigation: 'Navigation',
        transitions: 'Transitions',
        display: 'Affichage',
        controls: 'Contrôles',
        fragments: 'Fragments',
        media: 'Médias',
        advanced: 'Avancé',
    },
};

export const UI_TEXTS = {
    en: {
        tabPresentation: 'Presentation',
        intro: 'Settings of the presentation engine. They are kept for this session of this deck only.',
        changed: 'changed for this session',
        reloadBadge: 'R',
        reloadHint: 'Needs a reload to take effect',
        lockedByUrl: 'Set by the URL',
        lockedHint:
            'This option is set in the address of the page, which wins over the session.',
        defaultValue: 'Code value',
        reset: 'Reset',
        resetHint:
            'Forget the changes made for this session and reload the page',
        applyChanges: 'Apply Changes',
        applying: 'Applying...',
        searchLabel: 'Search options',
        searchPlaceholder: 'Name, key or description',
        optionOne: 'option',
        optionMany: 'options',
        noResult: 'No option matches your search',
        modified: 'Modified',
        resetOptionBefore: 'Reset',
        resetOptionAfter: 'to the code value',
        errorNumber: 'Enter a number.',
        errorInteger: 'Enter a whole number.',
        errorRange: 'Between {min} and {max}.',
        errorMin: 'At least {min}.',
        errorMax: 'At most {max}.',
    },
    fr: {
        tabPresentation: 'Présentation',
        intro: 'Réglages du moteur de présentation. Ils ne sont conservés que pour cette session de ce deck.',
        changed: 'modifiées pour cette session',
        reloadBadge: 'R',
        reloadHint: 'Nécessite un rechargement pour prendre effet',
        lockedByUrl: "Imposée par l'URL",
        lockedHint:
            "Cette option est fixée dans l'adresse de la page, qui l'emporte sur la session.",
        defaultValue: 'Valeur du code',
        reset: 'Réinitialiser',
        resetHint:
            'Oublier les modifications de cette session et recharger la page',
        applyChanges: 'Appliquer',
        applying: 'Application...',
        searchLabel: 'Rechercher une option',
        searchPlaceholder: 'Nom, clé ou description',
        optionOne: 'option',
        optionMany: 'options',
        noResult: 'Aucune option ne correspond à la recherche',
        modified: 'Modifié',
        resetOptionBefore: 'Remettre',
        resetOptionAfter: 'à la valeur du code',
        errorNumber: 'Saisissez un nombre.',
        errorInteger: 'Saisissez un nombre entier.',
        errorRange: 'Entre {min} et {max}.',
        errorMin: 'Au moins {min}.',
        errorMax: 'Au plus {max}.',
    },
} as const satisfies Record<UiLang, Record<string, string>>;

export const REVEAL_OPTION_TEXTS: Record<UiLang, Record<string, OptionText>> = {
    en: {
        navigationMode: {
            label: 'Navigation mode',
            description:
                'Behavior of the arrows. default: up/down for vertical slides; linear: everything left/right; grid: keeps the same vertical position from one stack to the next.',
        },
        loop: {
            label: 'Loop',
            description: 'Go back to the first slide after the last one.',
        },
        rtl: {
            label: 'Right to left',
            description: 'Reverse the reading direction, for Arabic or Hebrew.',
        },
        mouseWheel: {
            label: 'Mouse wheel',
            description: 'Change slide with the mouse wheel.',
        },
        touch: {
            label: 'Touch',
            description: 'Navigate by swiping on a touch screen.',
        },
        overview: {
            label: 'Overview',
            description: 'Allow the slide overview (Escape or O key).',
        },
        help: {
            label: 'Shortcuts help',
            description: 'Show the shortcuts help with the ? key.',
        },
        pause: {
            label: 'Black screen',
            description: 'Allow the black screen (B key or dot).',
        },
        autoSlide: {
            label: 'Auto slide (ms)',
            description:
                'Time before moving on by itself. 0: only where data-autoslide is set; empty the field to turn it off.',
        },
        autoSlideStoppable: {
            label: 'Auto slide stoppable',
            description: 'Stop the automatic advance as soon as you interact.',
        },
        defaultTiming: {
            label: 'Default timing (s)',
            description:
                'Average time per slide, used by the pacing timer of the speaker view. Empty: not set.',
        },
        transition: {
            label: 'Slide transition',
            description:
                'Animation between two slides. A slide can override it with data-transition.',
        },
        transitionSpeed: {
            label: 'Transition speed',
            description: 'Speed of the slide transitions.',
        },
        backgroundTransition: {
            label: 'Background transition',
            description:
                'Animation of the full-screen backgrounds between slides. A slide can override it with data-background-transition.',
        },
        autoAnimate: {
            label: 'Auto-animate',
            description:
                'Animate automatically between two slides marked data-auto-animate.',
        },
        autoAnimateEasing: {
            label: 'Auto-animate easing',
            description: 'Acceleration curve of the automatic animation.',
        },
        autoAnimateDuration: {
            label: 'Auto-animate duration (s)',
            description: 'Duration of the automatic animation.',
        },
        autoAnimateUnmatched: {
            label: 'Auto-animate unmatched',
            description:
                'Also animate the elements with no counterpart on the other slide (fade).',
        },
        margin: {
            label: 'Margin',
            description:
                'Share of the screen left empty around the content, from 0 to 1.',
        },
        minScale: {
            label: 'Minimum scale',
            description: 'Smallest scale applied to the content.',
        },
        maxScale: {
            label: 'Maximum scale',
            description: 'Largest scale applied to the content.',
        },
        center: {
            label: 'Center vertically',
            description: 'Center the content vertically in the slide.',
        },
        progress: {
            label: 'Progress bar',
            description: 'Progress bar at the bottom of the screen.',
        },
        slideNumber: {
            label: 'Slide number',
            description:
                'Show the slide number and choose its format: h.v (horizontal.vertical), h/v, c (current) or c/t (current/total).',
        },
        showSlideNumber: {
            label: 'Slide number shown in',
            description:
                'Contexts where the number appears: everywhere, print only or speaker view only.',
        },
        hideInactiveCursor: {
            label: 'Hide idle cursor',
            description: 'Hide the mouse cursor after a period of inactivity.',
        },
        hideCursorTime: {
            label: 'Cursor hiding delay (ms)',
            description: 'Delay before the idle cursor is hidden.',
        },
        showHiddenSlides: {
            label: 'Show hidden slides',
            description: 'Show the slides marked data-visibility="hidden".',
        },
        viewDistance: {
            label: 'View distance',
            description:
                'Number of neighboring slides that are preloaded. Raise it if media are slow; lower it to save memory.',
        },
        mobileViewDistance: {
            label: 'Mobile view distance',
            description:
                'Same on mobile; keeping a lower value is better there.',
        },
        controls: {
            label: 'Controls',
            description:
                'On-screen navigation arrows: shown, hidden, or only in the speaker view.',
        },
        controlsTutorial: {
            label: 'Controls tutorial',
            description:
                'Small animated hints that teach the controls (the bouncing down arrow).',
        },
        controlsLayout: {
            label: 'Controls layout',
            description: 'Where the arrows go: bottom-right corner or edges.',
        },
        controlsBackArrows: {
            label: 'Back arrows',
            description: 'Visibility of the arrows that go back.',
        },
        fragments: {
            label: 'Fragments',
            description: 'Enable fragments (step-by-step reveals) globally.',
        },
        fragmentInURL: {
            label: 'Fragment in URL',
            description:
                'Put the current fragment in the URL, to resume at the right step.',
        },
        autoPlayMedia: {
            label: 'Autoplay media',
            description:
                'null: autoplay only with data-autoplay; true: everything starts; false: nothing starts.',
        },
        preloadIframes: {
            label: 'Preload iframes',
            description:
                'Preloading of data-src iframes. null: according to data-preload; true: all in range; false: only when visible.',
        },
        previewLinks: {
            label: 'Preview links',
            description:
                'Open links in a preview window (per link: data-preview-link).',
        },
        preventIframeAutoFocus: {
            label: 'Prevent iframe auto focus',
            description:
                'Stop an iframe from stealing the keyboard focus. Reveal 6 only.',
        },
    },
    fr: {
        navigationMode: {
            label: 'Mode de navigation',
            description:
                'Comportement des flèches. default : haut/bas pour les slides verticales ; linear : tout en gauche/droite ; grid : garde la même position verticale d’une pile à l’autre.',
        },
        loop: {
            label: 'Reboucler',
            description: 'Revient à la première slide après la dernière.',
        },
        rtl: {
            label: 'Droite à gauche',
            description:
                'Inverse le sens de lecture, pour l’arabe ou l’hébreu.',
        },
        mouseWheel: {
            label: 'Molette',
            description: 'Change de slide avec la molette de la souris.',
        },
        touch: {
            label: 'Tactile',
            description: 'Navigation par balayage sur écran tactile.',
        },
        overview: {
            label: 'Vue d’ensemble',
            description: 'Autorise la vue d’ensemble (touche Échap ou O).',
        },
        help: {
            label: 'Aide des raccourcis',
            description: 'Affiche l’aide des raccourcis avec la touche ?.',
        },
        pause: {
            label: 'Écran noir',
            description: 'Autorise l’écran noir (touche B ou point).',
        },
        autoSlide: {
            label: 'Défilement auto (ms)',
            description:
                'Durée avant d’avancer seul. 0 : seulement là où data-autoslide est présent ; videz le champ pour le désactiver.',
        },
        autoSlideStoppable: {
            label: 'Défilement auto interruptible',
            description:
                'Arrête le défilement automatique dès qu’on interagit.',
        },
        defaultTiming: {
            label: 'Durée par défaut (s)',
            description:
                'Temps moyen par slide, sert au chronomètre de rythme de la vue speaker. Vide : non défini.',
        },
        transition: {
            label: 'Transition de slide',
            description:
                'Animation entre deux slides. Une slide peut la surcharger avec data-transition.',
        },
        transitionSpeed: {
            label: 'Vitesse de transition',
            description: 'Vitesse des transitions de slide.',
        },
        backgroundTransition: {
            label: 'Transition d’arrière-plan',
            description:
                'Animation des arrière-plans plein écran entre slides. Une slide peut la surcharger avec data-background-transition.',
        },
        autoAnimate: {
            label: 'Animation automatique',
            description:
                'Anime automatiquement entre deux slides marquées data-auto-animate.',
        },
        autoAnimateEasing: {
            label: 'Courbe de l’animation automatique',
            description: 'Courbe d’accélération de l’animation automatique.',
        },
        autoAnimateDuration: {
            label: 'Durée de l’animation automatique (s)',
            description: 'Durée de l’animation automatique.',
        },
        autoAnimateUnmatched: {
            label: 'Animer les éléments sans équivalent',
            description:
                'Anime aussi les éléments sans équivalent sur l’autre slide (fondu).',
        },
        margin: {
            label: 'Marge',
            description:
                'Part de l’écran laissée vide autour du contenu, de 0 à 1.',
        },
        minScale: {
            label: 'Échelle minimale',
            description: 'Échelle minimale appliquée au contenu.',
        },
        maxScale: {
            label: 'Échelle maximale',
            description: 'Échelle maximale appliquée au contenu.',
        },
        center: {
            label: 'Centrer verticalement',
            description: 'Centre verticalement le contenu de la slide.',
        },
        progress: {
            label: 'Barre de progression',
            description: 'Barre de progression en bas de l’écran.',
        },
        slideNumber: {
            label: 'Numéro de slide',
            description:
                'Affiche le numéro de slide et choisit son format : h.v (horizontal.vertical), h/v, c (courant) ou c/t (courant/total).',
        },
        showSlideNumber: {
            label: 'Numéro affiché dans',
            description:
                'Contextes où le numéro apparaît : partout, impression seule ou vue speaker seule.',
        },
        hideInactiveCursor: {
            label: 'Masquer le curseur inactif',
            description:
                'Masque le curseur de la souris après un temps d’inactivité.',
        },
        hideCursorTime: {
            label: 'Délai de masquage du curseur (ms)',
            description: 'Délai avant masquage du curseur inactif.',
        },
        showHiddenSlides: {
            label: 'Afficher les slides cachées',
            description:
                'Affiche les slides marquées data-visibility="hidden".',
        },
        viewDistance: {
            label: 'Distance de préchargement',
            description:
                'Nombre de slides voisines préchargées. À monter si des médias tardent ; à baisser pour économiser la mémoire.',
        },
        mobileViewDistance: {
            label: 'Distance de préchargement (mobile)',
            description:
                'Idem sur mobile ; mieux vaut garder une valeur plus basse.',
        },
        controls: {
            label: 'Contrôles',
            description:
                'Flèches de navigation à l’écran : affichées, masquées, ou seulement dans la vue speaker.',
        },
        controlsTutorial: {
            label: 'Aide animée des contrôles',
            description:
                'Petits indices animés pour apprendre les contrôles (flèche du bas qui rebondit).',
        },
        controlsLayout: {
            label: 'Disposition des contrôles',
            description:
                'Emplacement des flèches : coin bas-droit ou bords de l’écran.',
        },
        controlsBackArrows: {
            label: 'Flèches « retour »',
            description: 'Visibilité des flèches qui reviennent en arrière.',
        },
        fragments: {
            label: 'Fragments',
            description:
                'Active les fragments (apparitions pas à pas) globalement.',
        },
        fragmentInURL: {
            label: 'Fragment dans l’URL',
            description:
                'Inclut le fragment courant dans l’URL, pour reprendre au bon pas.',
        },
        autoPlayMedia: {
            label: 'Lecture auto des médias',
            description:
                'null : lecture auto seulement avec data-autoplay ; true : tout se lance ; false : rien ne se lance.',
        },
        preloadIframes: {
            label: 'Préchargement des iframes',
            description:
                'Préchargement des iframes data-src. null : selon data-preload ; true : toutes à portée ; false : seulement quand visibles.',
        },
        previewLinks: {
            label: 'Prévisualiser les liens',
            description:
                'Ouvre les liens dans une fenêtre de prévisualisation (par lien : data-preview-link).',
        },
        preventIframeAutoFocus: {
            label: 'Empêcher le focus auto des iframes',
            description:
                'Empêche une iframe de voler le focus clavier. Reveal 6 uniquement.',
        },
    },
};

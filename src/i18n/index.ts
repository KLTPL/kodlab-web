// The page's copy in each language. Polish lives at /, English at /en/ (astro.config.mjs). Components take theirs
// from `copy(Astro.currentLocale)`; data shared by both languages (src/data/) holds `Localized` text and is read
// through `pick`. Lines the design breaks by hand are arrays, one entry per line: the CSS fits or stacks each one,
// so a translation keeps the same number of lines, of about the same length (CLAUDE.md).

import { en } from "./en";
import { pl } from "./pl";

export const LANGS = ["pl", "en"] as const;
export type Lang = (typeof LANGS)[number];
export type Localized = Record<Lang, string>;

/** Three lines, as the posters set them. */
type Lines = readonly [string, string, string];

export interface Copy {
  meta: {
    title: string;
    description: string;
    /** og:locale */
    locale: string;
    /** The link card's picture: the built hero, in this language. */
    image: string;
    imageAlt: string;
    /** What the business does, for search engines (src/components/StructuredData.astro). */
    business: string;
  };
  intro: {
    navLabel: string;
    nav: { oferta: string; realizacje: string; lab: string; oMnie: string; kontakt: string };
    /** The nav's button back to the raw page, to build it again. */
    rebuild: string;
    /** Names the button that shows every slide on one wall (src/scripts/wall.js), and that wall. */
    wall: string;
    /** Said after a slide's name on the wall, for its dot: the visitor has not been there yet. */
    unvisited: string;
    /** The raw page's greeting. */
    lede: string;
    /** "… ->", the button, "<-" */
    trigger: Lines;
    /** The hero's greeting, typed out once it is built (src/scripts/lede-type.js pauses at its "..."). */
    ledeBuilt: Lines;
    /** What screen readers hear as the build starts and ends. */
    building: string;
    built: string;
  };
  offer: {
    heading: Lines;
    services: readonly [Service, Service, Service];
    /** The button that takes the visitor's own drawing off the slide. */
    clear: string;
  };
  work: {
    heading: string;
    caption: string;
    /** Year, client, scope, address, status. */
    columns: readonly [string, string, string, string, string];
    /** In place of a screenshot not taken yet. */
    noShot: string;
    /** Names the button that opens a site's screenshot, before the client's name. */
    preview: string;
  };
  lab: {
    heading: string;
    lede: string;
    code: string;
    /** Name the phone track's arrows. */
    previous: string;
    next: string;
  };
  about: {
    /** The last line is the one the reel corrects (src/scripts/about-reel.js). */
    heading: Lines;
    /** The wrong endings the reel shows first and crosses out, each narrower than the last line. */
    reel: readonly string[];
    /** The paper plane those endings fold into (src/scripts/about-plane.js): what its button does, and the red pen's marks
        for a flight, worst to best, as at school, with what they are called. */
    plane: { throw: string; label: string; grades: readonly string[] };
    text: Lines;
  };
  /** `copy` is what the built page's button over the address does; `copied` is what its letters say once it is done. */
  contact: { heading: string; text: string; copy: string; copied: string; refused: string };
  footer: { taxId: string; phone: string; privacy: string; source: string; unbuild: string };
  notFound: { title: string; text: string; back: string };
  /** How this language names itself, in the other one's switch. */
  name: string;
}

interface Service {
  title: string;
  text: string;
}

const COPY: Record<Lang, Copy> = { pl, en };
const HOME: Record<Lang, string> = { pl: "/", en: "/en/" };

/** The language of the page being rendered: Astro.currentLocale. */
export function langOf(locale: string | undefined): Lang {
  const lang = LANGS.find((candidate) => candidate === locale);
  if (!lang) throw new Error(`No copy for locale ${locale}.`);
  return lang;
}

export const copy = (locale: string | undefined): Copy => COPY[langOf(locale)];

export const home = (lang: Lang): string => HOME[lang];

/** Text shared by both languages, or written in each. */
export const pick = (value: string | Localized, lang: Lang): string =>
  typeof value === "string" ? value : value[lang];

/** The other language: where its page is and what it calls itself. */
export function other(lang: Lang): { lang: Lang; href: string; name: string } {
  const to: Lang = lang === "pl" ? "en" : "pl";
  return { lang: to, href: HOME[to], name: COPY[to].name };
}

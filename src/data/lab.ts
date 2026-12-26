// Personal projects for the "Lab" slide, newest first. Each plate acts its project out in a small
// line drawing: `model` names it in src/scripts/lab-models/. A name that is the same in every language is a plain
// string; text is written in each (src/i18n/). Keep every description no longer than the Polish one: the plates'
// height budgets (site-lab.css, site-phone.css) assume it. Non-breaking spaces ( ) keep one-letter Polish words with the
// word after them, as in src/i18n/pl.ts.

import type { Localized } from "../i18n";

/** Each has a drawing and a toy that works by mouse and by finger: "Adding a Lab project" in CLAUDE.md. */
export type LabModel =
  | "eventownik" | "hydrosoil" | "warcabownik" | "openmerge" | "dotknij-obrazu" | "szachy" | "grafy";

export interface LabProject {
  title: string | Localized;
  /** Where the project runs, if it runs anywhere: the title links to it. */
  href?: string;
  /** The source code: one repository, or one per part (the link text is the part). */
  code: string | Record<string, string>;
  /** Where or when it was made: an event, or the years. */
  when: string | Localized;
  description: Localized;
  /** The tech, ending with a full stop. */
  stack: string;
  model: LabModel;
  /** Names the button that plays with the drawing from the keyboard (src/scripts/lab-toys.js). */
  play: Localized;
  /** Work just begun, worded as such: its plate is marked as under way. */
  now?: boolean;
}

export const lab: LabProject[] = [
  {
    title: "Eventownik",
    href: "https://eventownik.solvro.pl",
    code: {
      frontend: "https://github.com/Solvro/web-eventownik-v2",
      backend: "https://github.com/Solvro/backend-eventownik-v3",
    },
    when: { pl: "Teraz, w kole Solvro", en: "Now, at Solvro" },
    description: {
      pl: "Zapisy i organizacja wydarzeń studenckich na Politechnice Wrocławskiej. Dołączyłem do zespołu: frontend i backend.",
      en: "Sign-ups and organisation for student events at Wrocław Tech. I joined the team: frontend and backend.",
    },
    stack: "Next.js, NestJS.",
    model: "eventownik",
    play: { pl: "Zapisz kolejną osobę", en: "Sign up one more person" },
    now: true,
  },
  {
    title: "HydroSoil",
    href: "https://hydrosoil.kodlab.pl",
    code: "https://github.com/KLTPL/HydroSoil-hacknation2026",
    when: "HackNation 2026",
    description: {
      pl: "Rolnik podaje numer działki, a po pół minuty widzi, dokąd ucieka z niej woda i gdzie ją zatrzymać.",
      en: "A farmer enters a plot number and in 30 seconds sees where water runs off it and where to stop it.",
    },
    stack: "Python, TypeScript.",
    model: "hydrosoil",
    play: { pl: "Spuść na pole deszcz", en: "Let it rain on the field" },
  },
  {
    title: "Warcabownik",
    href: "https://warcabownik.pages.dev",
    code: "https://github.com/KLTPL/warcabownik",
    when: "Solvro, 2026",
    description: {
      pl: "Warcaby online na żywo, także z botem, który nauczył się grać metodą prób i błędów.",
      en: "Live online checkers, also against a bot that learned to play by trial and error.",
    },
    stack: "React, NestJS, PyTorch.",
    model: "warcabownik",
    play: { pl: "Zagraj ruch w warcabach", en: "Play a move in checkers" },
  },
  {
    title: "OpenMerge",
    href: "https://open-merge-ten.vercel.app",
    code: "https://github.com/HackYeah2026-Pro-Coding/open-merge-fullstack",
    when: "HackYeah 2026",
    description: {
      pl: "Płatne zadania w projektach open source. AI ocenia poprawkę, a po jej przyjęciu autor od razu dostaje nagrodę.",
      en: "Paid tasks in open-source projects. AI reviews the fix; once it is merged, the author gets paid right away.",
    },
    stack: "TypeScript, Rust, Solana.",
    model: "openmerge",
    play: { pl: "Dodaj zmianę do gałęzi", en: "Add a commit to the branch" },
  },
  {
    title: "Dotknij obrazu",
    code: "https://github.com/KLTPL/Dotknij-obrazu",
    when: "BEST Hacks 2026, Code For Culture",
    description: {
      pl: "Niewidomi poznają obraz dotykiem: obiekt pod palcem gra swój dźwięk, krawędzie wibrują, a podwójne stuknięcie czyta opis.",
      en: "Blind people explore a painting by touch: each object plays its sound, edges vibrate, a double tap reads its description.",
    },
    stack: "React Native.",
    model: "dotknij-obrazu",
    play: { pl: "Dotknij kolejnej rzeczy na obrazie", en: "Touch the next thing in the painting" },
  },
  {
    title: { pl: "Szachy online", en: "Online chess" },
    href: "https://kltpl-chess-game.vercel.app",
    code: "https://github.com/KLTPL/chess-game",
    when: "2022–2024",
    description: {
      pl: "Gra w szachy pisana ręcznie od zera: zasady, konta, zaproszenia i ruchy przeciwnika na żywo.",
      en: "Chess written by hand from scratch: rules, accounts, invites and the opponent’s moves, live.",
    },
    stack: "TypeScript, Astro, PostgreSQL.",
    model: "szachy",
    play: { pl: "Rusz skoczkiem", en: "Move the knight" },
  },
  {
    title: { pl: "Algorytmy grafowe", en: "Graph algorithms" },
    href: "https://graph-algorithms-visualisation.web.app/",
    code: "https://github.com/KLTPL/graph-algorithms-visualisation",
    when: "2023",
    description: {
      pl: "Wizualizacja, która krok po kroku pokazuje, jak BFS, DFS i algorytm Dijkstry szukają drogi w grafie.",
      en: "A step-by-step visualisation of how BFS, DFS and Dijkstra’s algorithm find a path through a graph.",
    },
    stack: "TypeScript, React.",
    model: "grafy",
    play: { pl: "Szukaj drogi do innego węzła", en: "Find the path to another node" },
  },
];

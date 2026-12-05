// Personal projects for the "Lab" slide, newest first. Each plate acts its project out in a small
// line drawing: `model` names it in src/scripts/lab-models/.

export type LabModel =
  | "eventownik" | "hydrosoil" | "warcabownik" | "openmerge" | "dotknij-obrazu" | "szachy" | "grafy";

export interface LabProject {
  title: string;
  /** Where the project runs, if it runs anywhere: the title links to it. */
  href?: string;
  /** The source code: one repository, or one per part (the link text is the part). */
  code: string | Record<string, string>;
  /** Where or when it was made: an event, or the years. */
  when: string;
  description: string;
  /** The tech, ending with a full stop. */
  stack: string;
  model: LabModel;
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
    when: "Teraz, w kole Solvro",
    description: "Zapisy i organizacja wydarzeń studenckich na Politechnice Wrocławskiej. Dołączyłem do zespołu: frontend i backend.",
    stack: "Next.js, NestJS.",
    model: "eventownik",
    now: true,
  },
  {
    title: "HydroSoil",
    href: "https://hydrosoil.kodlab.pl",
    code: "https://github.com/KLTPL/HydroSoil-hacknation2026",
    when: "HackNation 2026",
    description: "Rolnik podaje numer działki, a po pół minuty widzi, dokąd ucieka z niej woda i gdzie ją zatrzymać.",
    stack: "Python, TypeScript.",
    model: "hydrosoil",
  },
  {
    title: "Warcabownik",
    href: "https://warcabownik.pages.dev",
    code: "https://github.com/KLTPL/warcabownik",
    when: "Solvro, 2026",
    description: "Warcaby online na żywo, także z botem, który nauczył się grać metodą prób i błędów.",
    stack: "React, NestJS, PyTorch.",
    model: "warcabownik",
  },
  {
    title: "OpenMerge",
    href: "https://open-merge-ten.vercel.app",
    code: "https://github.com/HackYeah2026-Pro-Coding/open-merge-fullstack",
    when: "HackYeah 2026",
    description: "Płatne zadania w projektach open source. AI ocenia poprawkę, a po jej przyjęciu autor od razu dostaje nagrodę.",
    stack: "TypeScript, Rust, Solana.",
    model: "openmerge",
  },
  {
    title: "Dotknij obrazu",
    code: "https://github.com/KLTPL/Dotknij-obrazu",
    when: "BEST Hacks 2026, Code For Culture",
    description: "Niewidomi poznają obraz dotykiem: obiekt pod palcem gra swój dźwięk, krawędzie wibrują, a podwójne stuknięcie czyta opis.",
    stack: "React Native.",
    model: "dotknij-obrazu",
  },
  {
    title: "Szachy online",
    href: "https://kltpl-chess-game.vercel.app",
    code: "https://github.com/KLTPL/chess-game",
    when: "2022–2024",
    description: "Gra w szachy pisana ręcznie od zera: zasady, konta, zaproszenia i ruchy przeciwnika na żywo.",
    stack: "TypeScript, Astro, PostgreSQL.",
    model: "szachy",
  },
  {
    title: "Algorytmy grafowe",
    href: "https://graph-algorithms-visualisation.web.app/",
    code: "https://github.com/KLTPL/graph-algorithms-visualisation",
    when: "2023",
    description: "Wizualizacja, która krok po kroku pokazuje, jak BFS, DFS i algorytm Dijkstry szukają drogi w grafie.",
    stack: "TypeScript, React.",
    model: "grafy",
  },
];

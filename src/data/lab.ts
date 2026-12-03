// Personal projects for the "Lab" slide.

export interface LabProject {
  title: string;
  href: string;
  description: string;
  /** Tech or event, ending with a full stop. */
  meta: string;
  /** Source code, when it is not where `href` already points. */
  code?: string;
}

export const lab: LabProject[] = [
  {
    title: "Szachy online",
    href: "https://kltpl-chess-game.vercel.app",
    description: "Gra w szachy online, pisana ręcznie od zera w latach 2022–2024.",
    meta: "TypeScript.",
    code: "https://github.com/KLTPL/chess-game",
  },
  {
    title: "Hexonator RL",
    href: "https://github.com/KLTPL/hexonator-rl",
    description: "Gra w hex online z modelem uczenia ze wzmocnieniem.",
    meta: "TypeScript.",
  },
  {
    title: "Algorytmy grafowe",
    href: "https://graph-algorithms-visualisation.web.app/",
    description: "Wizualizacja pokazująca, jak działają różne algorytmy grafowe.",
    meta: "TypeScript.",
    code: "https://github.com/KLTPL/graph-algorithms-visualisation",
  },
  {
    title: "Dotknij obrazu",
    href: "https://github.com/KLTPL/Dotknij-obrazu",
    description: "Niewidomi poznają obraz dotykiem: obiekt pod palcem gra swój dźwięk, krawędzie wibrują, a podwójne stuknięcie czyta opis.",
    meta: "BEST Hacks 2026, Code For Culture.",
  },
  {
    title: "Pamięć na żywo",
    href: "https://github.com/KLTPL/Pamiec-na-zywo",
    description: "Seniorzy opowiadają o przeszłości, a ekran pokazuje pasujące archiwalne zdjęcia Wrocławia z lat 1945–1980.",
    meta: "BEST Hacks 2026.",
  },
  {
    title: "HydroSoil",
    href: "https://hydrosoil.kodlab.pl",
    description: "Analiza nawodnienia pól uprawnych i podpowiedzi, jak poprawić retencję gleby.",
    meta: "Python, HackNation 2026.",
    code: "https://github.com/KLTPL/HydroSoil-hacknation2026",
  },
];

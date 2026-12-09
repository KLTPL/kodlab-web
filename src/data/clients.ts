// Client sites for the "Realizacje" list, newest first.
// `shot` is a full-page screenshot for the hover preview (src/scripts/peek.js). Phone numbers,
// e-mail addresses and other people's names are rewritten and blurred before capture; sites that
// are gone are captured from their repos' dev servers. Text the same in every language is a plain string.
// On phones the scope never wraps and the status sits beside it: keep both short in every language.

import type { Localized } from "../i18n";

export interface Client {
  year: number;
  name: string;
  scope: string | Localized;
  address: string;
  status: string | Localized;
  /** Only for sites that are live and finished. */
  url?: string;
  /** Replaced or switched off by its owner: the name is drawn in outline. */
  offline?: boolean;
  shot: string;
}

export const clients: Client[] = [
  { year: 2026, name: "OptiQuest HalPark", scope: "Strona inwestycji", address: "optihalpark.pl", status: "W budowie", shot: "/img/work/optihalpark.webp" },
  { year: 2026, name: "OptiQuest ProEstate", scope: "Strona firmowa", address: "optiproestate.pl", status: "W budowie", shot: "/img/work/optiproestate.webp" },
  { year: 2026, name: "Śrub-Tech", scope: "Strona sklepu", address: "srubyolawa.pl", status: "Online", url: "https://srubyolawa.pl", shot: "/img/work/srubyolawa.webp" },
  { year: 2026, name: "Meeligo", scope: "Strona firmowa", address: "meeligo.pl", status: "Zastąpiona", offline: true, shot: "/img/work/meeligo.webp" },
  { year: 2023, name: "FTM Robots", scope: "Strona firmowa", address: "ftmrobots.pl", status: "Zastąpiona", offline: true, shot: "/img/work/ftmrobots.webp" },
  { year: 2023, name: "CertDOM", scope: "Strona usługowa", address: "tanieswiadectwaenergetyczne.pl", status: "Wyłączona", offline: true, shot: "/img/work/certdom.webp" },
];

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

const COMPANY: Localized = { pl: "Strona firmowa", en: "Company site" };
const BUILDING: Localized = { pl: "W budowie", en: "In progress" };
const REPLACED: Localized = { pl: "Zastąpiona", en: "Replaced" };

export const clients: Client[] = [
  { year: 2026, name: "OptiQuest HalPark", scope: { pl: "Strona inwestycji", en: "Property site" }, address: "optihalpark.pl", status: BUILDING, shot: "/img/work/optihalpark.webp" },
  { year: 2026, name: "OptiQuest ProEstate", scope: COMPANY, address: "optiproestate.pl", status: BUILDING, shot: "/img/work/optiproestate.webp" },
  { year: 2026, name: "Śrub-Tech", scope: { pl: "Strona sklepu", en: "Shop site" }, address: "srubyolawa.pl", status: "Online", url: "https://srubyolawa.pl", shot: "/img/work/srubyolawa.webp" },
  { year: 2026, name: "Meeligo", scope: COMPANY, address: "meeligo.pl", status: REPLACED, offline: true, shot: "/img/work/meeligo.webp" },
  { year: 2023, name: "FTM Robots", scope: COMPANY, address: "ftmrobots.pl", status: REPLACED, offline: true, shot: "/img/work/ftmrobots.webp" },
  { year: 2023, name: "CertDOM", scope: { pl: "Strona usługowa", en: "Service site" }, address: "tanieswiadectwaenergetyczne.pl", status: { pl: "Wyłączona", en: "Offline" }, offline: true, shot: "/img/work/certdom.webp" },
];

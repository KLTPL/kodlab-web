import type { Copy } from "./index";

// Non-breaking spaces ( ) keep one-letter words with the word after them, as Polish typesetting does.
export const pl: Copy = {
  meta: {
    title: "KodLab – strony internetowe, Kacper Lebiedziński",
    description: "KodLab Kacper Lebiedziński. Projektuję, koduję i utrzymuję strony oraz aplikacje internetowe.",
    locale: "pl_PL",
    image: "/img/og.png",
    imageAlt: "Napis KodLab i powitanie: Cześć, jestem Kacper. Robię strony internetowe... i nie tylko.",
    business: "Projektuję, koduję i utrzymuję strony oraz aplikacje internetowe.",
  },
  intro: {
    navLabel: "Nawigacja",
    nav: { oferta: "Oferta", realizacje: "Realizacje", lab: "Lab", oMnie: "O mnie", kontakt: "Kontakt" },
    rebuild: "Zbuduj od zera",
    wall: "Wszystkie slajdy",
    unvisited: "jeszcze nieodwiedzony",
    lede: "Cześć, jestem Kacper. To jest moja strona internetowa.",
    trigger: ["Musisz mi pomóc ją zbudować ->", "Zbuduj ją", "<-"],
    ledeBuilt: ["Cześć, jestem Kacper.", "Robię strony internetowe...", "i nie tylko."],
    building: "Buduję stronę.",
    built: "Strona zbudowana.",
  },
  offer: {
    heading: ["Jedna osoba", "od projektu", "po publikację."],
    services: [
      {
        title: "Strony internetowe",
        text: "Wizytówki, strony firm i usług, landing page. Szybkie, wygodne na telefonie i przygotowane pod Google.",
      },
      {
        title: "Aplikacje webowe",
        text: "Rezerwacje, panele klienta i narzędzia na miarę. Frontend, backend i baza danych.",
      },
      {
        title: "Opieka po starcie",
        text: "Domena, hosting, aktualizacje i nowe funkcje. Piszesz do jednej osoby.",
      },
    ],
    clear: "Wyczyść",
  },
  work: {
    heading: "Strony, które zbudowałem dla innych.",
    caption: "Strony dla klientów, od najnowszej",
    columns: ["Rok", "Klient", "Zakres", "Adres", "Status"],
    noShot: "Podgląd w przygotowaniu",
    preview: "Podgląd strony",
  },
  lab: {
    heading: "Rzeczy, które buduję dla siebie.",
    lede: "Po godzinach i na hackathonach.",
    code: "Kod",
    previous: "Poprzedni projekt",
    next: "Następny projekt",
  },
  about: {
    heading: ["Strony", "robię od", "podstawówki."],
    reel: ["wczoraj.", "lat."],
    plane: { throw: "Rzuć samolotem", label: "Ocena za lot", grades: ["1", "2", "3", "4", "5", "6"] },
    text: [
      "Nazywam się Kacper Lebiedziński. Studiuję Informatykę Algorytmiczną na Politechnice Wrocławskiej i jestem fullstack developerem w kole naukowym Solvro.",
      "KodLab to moja jednoosobowa firma. Rozmawiasz bezpośrednio ze mną, od pierwszego szkicu po publikację i opiekę.",
      "Na co dzień piszę w TypeScripcie: Next.js, NestJS, Astro, React, PostgreSQL, Docker.",
    ],
  },
  contact: {
    heading: "Gotowe.",
    text: "Tę stronę już zbudowaliśmy, więc teraz pora na Twoją. Napisz, czego potrzebujesz.",
    copy: "Kopiuj adres",
    copied: "Skopiowano.",
    refused: "Nie udało się skopiować. Adres jest zaznaczony.",
  },
  footer: {
    taxId: "NIP",
    phone: "510 026 152",
    privacy: "Bez ciasteczek i śledzenia.",
    source: "Kod tej strony",
    unbuild: "Pokaż bez CSS",
  },
  notFound: {
    title: "Nie ma takiej strony – KodLab",
    text: "Tej strony jeszcze nie zbudowaliśmy.",
    back: "Wróć na kodlab.pl",
  },
  name: "Polski",
};

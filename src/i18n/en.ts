import type { Copy } from "./index";

// British spelling. Lines the posters fit to the width keep about the Polish lines' lengths: a shorter line is set
// bigger (site-en.css holds what English needs on top). The ellipsis stays three ASCII dots: the hero's caret
// pauses on them (src/scripts/lede-type.js).
export const en: Copy = {
  meta: {
    title: "KodLab – websites, Kacper Lebiedziński",
    description: "KodLab Kacper Lebiedziński. I design, build and look after websites and web apps.",
    locale: "en_GB",
    image: "/img/og-en.png",
    imageAlt: "The KodLab wordmark and a greeting: Hi, I’m Kacper. I build websites... and more.",
    business: "I design, build and look after websites and web apps.",
  },
  intro: {
    navLabel: "Navigation",
    nav: { oferta: "Services", realizacje: "Work", lab: "Lab", oMnie: "About", kontakt: "Contact" },
    rebuild: "Build from scratch",
    wall: "All slides",
    unvisited: "not visited yet",
    lede: "Hi, I’m Kacper. This is my website.",
    trigger: ["You need to help me build it ->", "Build it", "<-"],
    ledeBuilt: ["Hi, I’m Kacper.", "I build websites...", "and more."],
    building: "Building the page.",
    built: "Page built.",
  },
  offer: {
    heading: ["One person", "from the brief", "to the launch."],
    services: [
      {
        title: "Websites",
        text: "One-page sites, company and service websites, landing pages. Fast, easy to use on a phone and ready for Google.",
      },
      {
        title: "Web apps",
        text: "Bookings, client portals and custom tools. Frontend, backend and database.",
      },
      {
        title: "Care after launch",
        text: "Domain, hosting, updates and new features. You deal with one person.",
      },
    ],
    clear: "Clear",
  },
  work: {
    heading: "Sites I’ve built for others.",
    caption: "Client sites, newest first",
    columns: ["Year", "Client", "Scope", "Address", "Status"],
    noShot: "Preview coming soon",
    preview: "Site preview",
  },
  lab: {
    heading: "Things I build for myself.",
    lede: "After hours and at hackathons.",
    code: "Code",
    previous: "Previous project",
    next: "Next project",
  },
  about: {
    heading: ["Coding", "websites since", "primary school."],
    reel: ["yesterday.", "forever."],
    plane: { throw: "Throw the plane", label: "Grade for the flight", grades: ["F", "D", "C", "B", "A", "A+"] },
    text: [
      "My name is Kacper Lebiedziński. I study Algorithmic Computer Science at Wrocław Tech and I’m a full-stack developer in the Solvro student research group.",
      "KodLab is my one-person business. You talk to me directly, from the first sketch to launch and aftercare.",
      "Day to day I write TypeScript: Next.js, NestJS, Astro, React, PostgreSQL, Docker.",
    ],
  },
  contact: {
    heading: "Done.",
    text: "We’ve built this site, so now it’s time for yours. Tell me what you need.",
    copy: "Copy the address",
    copied: "Copied.",
    refused: "It could not be copied. The address is selected.",
  },
  footer: {
    taxId: "NIP (Polish tax ID)",
    phone: "+48 510 026 152",
    privacy: "No cookies, no tracking.",
    source: "This site’s code",
    unbuild: "Show without CSS",
  },
  notFound: {
    title: "No such page – KodLab",
    text: "We haven’t built this page yet.",
    back: "Back to kodlab.pl",
  },
  name: "English",
};

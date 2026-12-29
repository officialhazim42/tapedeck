export const SITE = {
  name: "TapeDeck",
  email: "hazimbashir.dev@gmail.com",
  portfolio: "https://haxim.vercel.app",
  owner: "Hazim Bashir Faqeer",
  updated: "29 December 2026",
};

export const LEGAL = {
  privacy: "Privacy Policy",
  terms: "Terms of Use",
  refund: "Refund Policy",
  license: "License",
  about: "About & Contact",
} as const;

export type LegalSlug = keyof typeof LEGAL;

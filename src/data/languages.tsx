export const languages = [
  {
    code: "fr",
    name: "Français",
    slogan: "Un mot par jour fait toute la différence.",
    flag: (
      <>
        <rect width="22" height="64" fill="#2452a4"/>
        <rect x="22" width="20" height="64" fill="#fff"/>
        <rect x="42" width="22" height="64" fill="#e34b55"/>
      </>
    ),
  },
  {
    code: "en",
    name: "English",
    slogan: "One word a day makes a difference.",
    flag: (
      <>
        <rect width="64" height="64" fill="#244785"/>
        <path d="M-6 2 6-7l64 60-12 9zm76 0-12-9L-6 53l12 9z" fill="#fff"/>
        <path d="M-6 4 1-2l69 62-7 6zm76 0-7-6L-6 60l7 6z" fill="#c83d4b"/>
        <path d="M25 0h14v64H25zM0 25h64v14H0z" fill="#fff"/>
        <path d="M28 0h8v64h-8zM0 28h64v8H0z" fill="#c83d4b"/>
      </>
    ),
  },
  {
    code: "de",
    name: "Deutsch",
    slogan: "Ein Wort am Tag macht den Unterschied.",
    flag: (
      <>
        <rect width="64" height="22" fill="#25262a"/>
        <rect y="22" width="64" height="20" fill="#cf3e4c"/>
        <rect y="42" width="64" height="22" fill="#f2c64f"/>
      </>
    ),
  },
  {
    code: "hu",
    name: "Magyar",
    slogan: "Napi egy szó is sokat számít.",
    flag: (
      <>
        <rect width="64" height="22" fill="#d65360"/>
        <rect y="22" width="64" height="20" fill="#fff"/>
        <rect y="42" width="64" height="22" fill="#4d8c68"/>
      </>
    ),
  },
  {
    code: "es",
    name: "Español",
    slogan: "Una palabra al día marca la diferencia.",
    flag: (
      <>
        <rect width="64" height="16" fill="#d74a56"/>
        <rect y="16" width="64" height="32" fill="#f2c85b"/>
        <rect y="48" width="64" height="16" fill="#d74a56"/>
        <rect x="17" y="25" width="7" height="14" rx="2" fill="#b45b52"/>
        <circle cx="20.5" cy="23" r="2" fill="#c59c48"/>
      </>
    ),
  },
  {
    code: "it",
    name: "Italiano",
    slogan: "Una parola al giorno fa la differenza.",
    flag: (
      <>
        <rect width="22" height="64" fill="#3b9a75"/>
        <rect x="22" width="20" height="64" fill="#fff"/>
        <rect x="42" width="22" height="64" fill="#d95860"/>
      </>
    ),
  },
  {
    code: "nl",
    name: "Nederlands",
    slogan: "Eén woord per dag maakt het verschil.",
    flag: (
      <>
        <rect width="64" height="22" fill="#d7505d"/>
        <rect y="22" width="64" height="20" fill="#fff"/>
        <rect y="42" width="64" height="22" fill="#4776ad"/>
      </>
    ),
  },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];

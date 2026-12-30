import BritishFlagIcon from "../icons/flags/BritishFlagIcon";
import DutchFlagIcon from "../icons/flags/DutchFlagIcon";
import FrenchFlagIcon from "../icons/flags/FrenchFlagIcon";
import GermanFlagIcon from "../icons/flags/GermanFlagIcon";
import HungarianFlagIcon from "../icons/flags/HungarianFlagIcon";
import ItalianFlagIcon from "../icons/flags/ItalianFlagIcon";
import SpanishFlagIcon from "../icons/flags/SpanishFlagIcon";

export const languages = [
  {
    code: "fr",
    name: "Français",
    slogan: "Un mot par jour fait toute la différence.",
    Flag: FrenchFlagIcon,
  },
  {
    code: "en",
    name: "English",
    slogan: "One word a day makes a difference.",
    Flag: BritishFlagIcon,
  },
  {
    code: "de",
    name: "Deutsch",
    slogan: "Ein Wort am Tag macht den Unterschied.",
    Flag: GermanFlagIcon,
  },
  {
    code: "hu",
    name: "Magyar",
    slogan: "Napi egy szó is sokat számít.",
    Flag: HungarianFlagIcon,
  },
  {
    code: "es",
    name: "Español",
    slogan: "Una palabra al día marca la diferencia.",
    Flag: SpanishFlagIcon,
  },
  {
    code: "it",
    name: "Italiano",
    slogan: "Una parola al giorno fa la differenza.",
    Flag: ItalianFlagIcon,
  },
  {
    code: "nl",
    name: "Nederlands",
    slogan: "Eén woord per dag maakt het verschil.",
    Flag: DutchFlagIcon,
  },
] as const;

export type LanguageCode = (typeof languages)[number]["code"];

import { createGlobalStyle } from "styled-components";
import regular from "./fonts/dm-sans-400.ttf";
import medium from "./fonts/dm-sans-500.ttf";
import semibold from "./fonts/dm-sans-600.ttf";
import bold from "./fonts/dm-sans-700.ttf";

export const GlobalStyle = createGlobalStyle`
  @font-face {
    font-family: "DM Sans";
    src: url("${regular}");
    font-weight: 400;
    font-display: optional;
  }

  @font-face {
    font-family: "DM Sans";
    src: url("${medium}");
    font-weight: 500;
    font-display: optional;
  }

  @font-face {
    font-family: "DM Sans";
    src: url("${semibold}");
    font-weight: 600;
    font-display: optional;
  }

  @font-face {
    font-family: "DM Sans";
    src: url("${bold}");
    font-weight: 700;
    font-display: optional;
  }

  body {
    margin: 0;
    font-family: "DM Sans", sans-serif;
    color: #111217;
  }
`;

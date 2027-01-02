import styled from "styled-components";
import { Header, TopicLayout } from "./TopicPage.styles";

// Only the article scrolls. Its side margins remain tap targets when a translation is open.
export const ReadingLayout = styled(TopicLayout)`
  --side: min(10.68vw, 116px);
  --space: clamp(16px, 3.2dvh, 36px);
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: auto minmax(108px, 1fr) auto;
  min-height: 0;
  row-gap: var(--space);
  padding: clamp(18px, 6.9dvh, 100px) 0 clamp(20px, 7.46dvh, 108px);
  overflow-y: auto;
  color: #111217;

  @media (max-width: 700px) {
    --side: clamp(18px, 5.7vw, 40px);
    padding-block: max(16px, env(safe-area-inset-top)) max(18px, env(safe-area-inset-bottom));
  }

  @media (max-height: 700px) {
    padding-block: 12px;
    --space: 14px;
  }
`;

export const ReadingHeader = styled(Header)`
  margin: 0 var(--side);
  column-gap: clamp(10px, 3.3vw, 36px);
  h1 {
    font-size: clamp(26px, 4.8vw, 52px);
    letter-spacing: -0.029em;
    text-wrap: pretty;
    overflow-wrap: anywhere;
  }
  p {
    padding: 0;
    font-size: clamp(16px, 2.2vw, 24px);
    font-weight: 600;
    line-height: 1.2;
    overflow-wrap: anywhere;
  }
  p span { margin-inline: 0.52em; }
  @media (max-height: 700px) {
    h1 { font-size: clamp(23px, 4vw, 34px); }
    p { font-size: 15px; }
  }
`;

export const ModeSwitch = styled.div`
  grid-column: 1 / -1;
  box-sizing: border-box;
  width: min(100%, 476px);
  display: flex;
  padding: 5px;
  margin: clamp(12px, 2.1dvh, 30px) auto 0;
  background: #f0f3f7;
  border: 1px solid #e3e8ee;
  border-radius: 21px;

  label { position: relative; flex: 1; }
  input {
    position: absolute;
    inset: 0;
    margin: 0;
    opacity: 0;
    width: 100%;
    height: 100%;
    cursor: pointer;
  }
  span {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(6px, 1vw, 11px);
    height: clamp(42px, min(5vw, 6.6dvh), 54px);
    border-radius: 16px;
    font-size: clamp(16px, 2vw, 22px);
    font-weight: 600;
    color: #626f82;
  }
  svg {
    width: 1.14em;
    height: 1.14em;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  input:checked + span {
    color: #1c2a3f;
    background: white;
    box-shadow: 0 1px 3px rgb(27 46 75 / 12%), 0 4px 10px rgb(27 46 75 / 4%);
  }
  input:checked + span svg { color: var(--blue); }
  input:focus-visible + span { outline: 3px solid var(--blue); }
  @media (max-height: 530px) { margin-top: 4px; }
`;

export const Hint = styled.div`
  grid-column: 1 / -1;
  margin-top: clamp(4px, 1vh, 12px);
  font-weight: 500;
  font-size: clamp(14px, 1.66vw, 18px);
  line-height: 1.45;
  color: #626f82;
  text-align: center;
  &[role="alert"] { color: #943f39; }

  && button {
    border: 0;
    background: transparent;
    font: inherit;
    text-decoration: underline;
    color: inherit;
    cursor: pointer;
    padding: 0 6px;
  }
`;

export const ReadingScroll = styled.section`
  overflow-y: auto;
  overscroll-behavior: contain;
  scroll-padding-block: 14px;
  scrollbar-width: thin;
  min-height: 0;
  padding-inline: var(--side);
  mask-image: linear-gradient(black calc(100% - 34px), transparent);
`;

export const ReadingText = styled.article`
  display: flow-root;
  padding: 0 0 30px;
  font-size: clamp(19px, 2.49vw, 27px);
  font-weight: 400;
  line-height: 1.5;
  overflow-wrap: anywhere;
  text-align: left;
  white-space: pre-wrap;

  p { margin: 0 0 0.82em; }
  &[data-mode="highlight"] {
    -webkit-touch-callout: none;
    -webkit-user-select: text;
    user-select: text;
    cursor: text;
  }
  ::selection { background: #d6e0ee; }
  [role="button"] { cursor: pointer; }
  [role="button"]:focus-visible { outline: 2px solid var(--blue); outline-offset: 3px; }
  [data-translated="true"] {
    background: #ece7fa;
    box-shadow: 0 0 0 3px #ece7fa;
    border-radius: 8px;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  mark {
    background: #cfe0f5;
    box-shadow: 0 0 0 2px #cfe0f5;
    border-radius: 0.33em;
    color: inherit;
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  mark[data-pending="true"] { background: #e4e8ed; box-shadow: 0 0 0 2px #e4e8ed; }
`;

export const ReadingActions = styled.footer`
  margin-inline: var(--side);
  display: flex;
  justify-content: flex-end;
  min-width: 0;

  button {
    font-size: clamp(17px, 2.3vw, 25px);
    line-height: 1.3;
    cursor: pointer;
    font-weight: 600;
    border: 0;
    border-radius: 999px;
    min-height: clamp(48px, 6vw, 66px);
    width: max(49%, min(100%, 210px));
    background: var(--blue);
    color: white;
  }
  button:focus-visible { outline: 3px solid var(--blue); outline-offset: 4px; }
  button:disabled { cursor: progress; opacity: .66; }
  button[data-action="discarded"] { background: #f5e4e2; color: #904a46; }
  button[data-action="translation"] {
    box-sizing: border-box;
    width: 100%;
    padding: clamp(14px, 2.25vw, 24px) clamp(16px, 2.8vw, 30px);
    background: #f7f5fd;
    border: 1px solid #dcd7ee;
    border-radius: clamp(18px, 2.4vw, 26px);
    box-shadow: 0 4px 14px rgb(58 46 104 / 6%);
    color: #303342;
    text-align: left;
    overflow-wrap: anywhere;
    font-size: clamp(18px, 2.4vw, 26px);
    font-weight: 400;
    line-height: 1.42;
  }
`;

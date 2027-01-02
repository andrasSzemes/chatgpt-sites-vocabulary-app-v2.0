import styled, { css } from "styled-components";
import { ReadingList } from "./LibraryPage.styles";

export const TopicTitle = styled.h2`
  grid-column: 1 / -1;
  margin: 0 0 10px;
  color: #64728a;
  overflow-wrap: anywhere;
  font-size: clamp(17px, 2.4vw, 24px);
  font-weight: 600;
`;

const roundButtons = css`
  button {
    display: grid;
    place-items: center;
    flex-shrink: 0;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    cursor: pointer;
    background: #f0f3f7;
    color: var(--blue);
    border: 1px solid #cbd7e6;
  }

  svg {
    width: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  button[aria-pressed="true"], button[aria-expanded="true"] { background: var(--blue); color: white; }
  button:focus-visible { outline: 3px solid #9bb9df; outline-offset: 3px; }
`;

export const SelectionTools = styled.div`
  ${roundButtons}
  display: flex;
  align-items: center;
  gap: 16px;
  margin-bottom: clamp(10px, 2vh, 20px);
  color: #64728a;
  font-size: clamp(14px, 1.8vw, 19px);
  font-weight: 500;
`;

export const CardRows = styled(ReadingList)`
  display: flex;
  flex-direction: column;
  gap: clamp(12px, 2vw, 22px);
  && li { flex-shrink: 0; margin-top: 0; }
`;

export const Actions = styled.fieldset`
  display: flex;
  gap: clamp(6px, 1vw, 12px);
  padding: 0;
  border: none;
  margin: 0 0 0 auto;
  min-width: 0;

  && button { color: #1b2029; }
  && button:first-child { color: #b05950; background: #f5e4e1; border-color: transparent; }
  && button:last-child { border-color: var(--blue); }
  &:disabled { opacity: 0.6; }
`;

export const CardRow = styled.li`
  border: 1px solid #d7dfe9;
  border-radius: clamp(18px, 2.5vw, 27px);
  padding: clamp(12px, 1.8vw, 20px);
  background: #fafbfd;
  overflow-wrap: anywhere;
  font-size: clamp(17px, 2.1vw, 21px);
  line-height: 1.5;

  header {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: clamp(6px, 1vw, 11px);
  }

  h2 {
    margin: 0;
    font-size: clamp(21px, 2.8vw, 30px);
    line-height: 1.2;
    letter-spacing: -0.02em;
  }

  header > span {
    display: grid;
    place-items: center;
    background: #e9edf3;
    border-radius: 999px;
    padding: 5px 10px;
    font-size: clamp(13px, 1.6vw, 16px);
    font-weight: 700;
    color: #626f82;
  }

  ${roundButtons}

  p { margin: 0; white-space: pre-wrap; }
  header + p { margin-top: 10px; }
  header + p, p + p { color: #627087; }
`;

export const Example = styled.div`
  margin-top: 16px;
  padding: clamp(14px, 2.5vw, 30px);
  background: white;
  border: 1px solid #dce3ed;
  border-radius: 20px;

  p[data-selection-enabled="true"] {
    -webkit-touch-callout: none;
    -webkit-user-select: text;
    user-select: text;
    cursor: text;
  }
  p + p { border-top: 1px solid #e4e9ef; margin-top: 14px; padding-top: 14px; }
  mark { border-radius: 0.3em; background: #f6e8bd; color: inherit; }
  mark[data-pending="true"] { background: #e4e8ed; }
  mark[data-pending="false"] { background: #cfe0f5; }
  mark[role="button"] { cursor: pointer; }
  mark:focus-visible { outline: 2px solid var(--blue); }
`;

export const Feedback = styled.footer`
  color: #a43e36;
  margin-top: 10px;
  font-size: 16px;
  && button {
    display: inline;
    margin-left: 10px;
    background: none;
    border: 0;
    width: auto;
    font-weight: 600;
  }
`;

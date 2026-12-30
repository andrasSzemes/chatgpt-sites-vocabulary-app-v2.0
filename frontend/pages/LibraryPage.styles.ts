import styled from "styled-components";
import { AddTopicButton } from "./TopicPage.styles";

export const PrepareButton = styled(AddTopicButton)`
  && { padding-inline: clamp(20px, 2.5vw, 28px); }
`;

export const EmptyState = styled.div`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: clamp(18px, 3vh, 30px);
  text-align: center;
  color: #677287;
  font-size: clamp(17px, 2.2vw, 22px);
  font-weight: 500;
  line-height: 1.45;

  p { margin: 0; }

  ${PrepareButton} {
    align-self: center;
    margin: 0;
  }
`;

export const Filters = styled.div`
  display: grid;
  grid-template-columns: repeat(6, minmax(0, 86px));
  justify-content: center;
  gap: clamp(5px, 2.65vw, 29px);
  margin: 4px 0 clamp(20px, 3.2vw, 34px);

  button {
    position: relative;
    aspect-ratio: 1;
    border: 0;
    border-radius: 50%;
    background: #eef2f6;
    color: #64748b;
    font-size: clamp(15px, 2.6vw, 27px);
    font-weight: 600;
    cursor: pointer;

    &[aria-pressed="true"] { color: white; background: var(--blue); }
    &:focus-visible { outline: 3px solid #9bb9df; outline-offset: 3px; }
    &:hover { box-shadow: inset 0 0 0 2px #99b4d7; }
  }

  span {
    display: grid;
    place-items: center;
    position: absolute;
    bottom: -3px;
    right: -3px;
    min-width: clamp(18px, 3vw, 30px);
    height: clamp(18px, 3vw, 30px);
    border: clamp(2px, 0.3vw, 3px) solid white;
    padding-inline: 1px;
    border-radius: 999px;
    background: var(--blue);
    color: white;
    font-size: clamp(11px, 1.6vw, 15px);
    font-weight: 700;
    line-height: 1;
  }
`;

export const ReadingLabel = styled.div`
  padding: 0 0 12px clamp(14px, 2.3vw, 24px);
  font-size: clamp(12px, 1.5vw, 14px);
  font-weight: 700;
  letter-spacing: 0.04em;
  color: #778398;
  text-transform: uppercase;
`;

export const ReadingList = styled.ul`
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
  list-style: none;
  padding: 0;
  margin: 0;

  li + li { margin-top: clamp(8px, 1vw, 10px); }
  [role="status"] { text-align: center; margin-top: 2em; color: #677287; }
`;

export const ReadingRow = styled.button`
  && { padding: 10px clamp(12px, 2.4vw, 24px); }
  width: 100%;
  min-height: clamp(62px, 7.4vw, 78px);
  display: flex;
  align-items: center;
  gap: clamp(8px, 1.6vw, 16px);
  border: 1px solid #d7dce3;
  border-radius: clamp(16px, 2.2vw, 23px);
  background: #fbfcfe;
  color: #20252d;
  text-align: left;
  font-size: clamp(16px, 2.1vw, 20px);
  font-weight: 600;
  cursor: pointer;

  &:hover, &:focus-visible { border-color: var(--blue); background: #f0f5fb; }
  &:focus-visible { outline-offset: -3px; }
  span { flex: 1; overflow-wrap: anywhere; }
  small {
    display: flex;
    align-items: center;
    gap: 7px;
    color: var(--blue);
    font-size: clamp(11px, 1.3vw, 13px);
    font-weight: 700;
    letter-spacing: 0.06em;
    text-transform: uppercase;
    white-space: nowrap;

    &::before {
      content: "";
      width: 8px;
      height: 8px;
      background: currentColor;
      border-radius: 50%;
    }
  }

  strong {
    display: grid;
    place-items: center;
    width: clamp(40px, 5vw, 52px);
    height: clamp(32px, 4vw, 40px);
    border-radius: 999px;
    background: #eef2f6;
    color: #627186;
    font-size: clamp(14px, 1.6vw, 16px);
  }

  @media (max-width: 520px) {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    row-gap: 4px;
    strong { grid-column: 2; grid-row: 1 / -1; }
    small { grid-column: 1; grid-row: 2; }
  }
`;

export const ReadingText = styled.article`
  overflow-y: auto;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
  max-width: 70ch;
  font-size: clamp(18px, 2.3vw, 24px);
  line-height: 1.55;
  -webkit-user-select: text;
  user-select: text;
`;

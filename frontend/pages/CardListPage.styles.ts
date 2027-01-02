import styled from "styled-components";

export const TopicTitle = styled.h2`
  grid-column: 1 / -1;
  margin: 0 0 10px;
  color: #64728a;
  overflow-wrap: anywhere;
  font-size: clamp(17px, 2.4vw, 24px);
  font-weight: 600;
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

  button[aria-expanded="true"] { background: var(--blue); color: white; }
  button:focus-visible { outline: 3px solid #9bb9df; outline-offset: 3px; }

  div {
    margin-top: 16px;
    padding: clamp(14px, 2vw, 24px);
    background: white;
    border: 1px solid #dce3ed;
    border-radius: 20px;
    user-select: text;
    -webkit-user-select: text;
  }

  p { margin: 0; white-space: pre-wrap; }
  header + p { margin-top: 10px; }
  p + p { border-top: 1px solid #e4e9ef; margin-top: 14px; padding-top: 14px; }
  mark { border-radius: 5px; background: #f7e9bc; color: inherit; }
`;

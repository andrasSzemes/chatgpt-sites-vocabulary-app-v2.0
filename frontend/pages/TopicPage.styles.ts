import styled, { css, keyframes } from "styled-components";

export const TopicLayout = styled.main`
  --blue: #3f6fae;
  --gutter: clamp(16px, 8vw, 86px);
  --edit-size: clamp(32px, 4.1vw, 44px);
  --row-padding: clamp(8px, 1.85vw, 20px);
  --gap: clamp(4px, 1.5vw, 16px);
  --count-width: clamp(75px, 10vw, 98px);
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  -webkit-user-select: none;
  user-select: none;
  max-width: 1086px;
  height: 100dvh;
  min-height: 460px;
  margin: 0 auto;
  padding: clamp(16px, 7vh, 100px) var(--gutter) clamp(16px, 6vh, 86px);

  button {
    font-family: inherit;
    padding: 0;
    opacity: 1;
  }

  @media (max-width: 680px) {
    --gutter: 4vw;
  }

  @media (max-width: 520px) {
    --count-width: 20vw;
  }
`;

export const Header = styled.header`
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  row-gap: 4px;
  margin-bottom: clamp(14px, 1.6vh, 22px);

  h1 {
    margin: 0;
    overflow-wrap: anywhere;
    font-size: clamp(26px, 5vw, 48px);
    letter-spacing: -0.027em;
    line-height: 1.05;
  }

  p {
    grid-column: 1 / -1;
    margin: 0;
    padding-right: 5%;
    color: #677287;
    font-size: clamp(14px, 2vw, 19px);
    line-height: 1.4;
  }
`;

export const CloseButton = styled.button`
  display: grid;
  place-items: center;
  width: clamp(44px, 6.6vw, 72px);
  aspect-ratio: 1;
  margin-right: -8px;
  border: 0;
  background: transparent;
  cursor: pointer;
  color: #050505;
`;

export const ActivitySwitch = styled.div`
  display: grid;
  grid-template-columns: 1fr 1fr;
  box-sizing: border-box;
  min-height: clamp(52px, 7vw, 76px);
  padding: 5px;
  margin-bottom: clamp(16px, 2.2vh, 32px);
  border: 1px solid #e3e8ee;
  border-radius: 23px;
  background: #f0f3f7;

  button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: clamp(5px, 1.1vw, 12px);
    border: 0;
    border-radius: 18px;
    background: transparent;
    color: #626f82;
    font-size: clamp(14px, 2.2vw, 22px);
    font-weight: 600;
    letter-spacing: -0.016em;
  }

  button[aria-pressed="false"] { cursor: pointer; }
  button[aria-pressed="false"]:hover { color: var(--blue); }
  button:focus-visible { outline: 3px solid var(--blue); outline-offset: 1px; }

  svg {
    width: clamp(18px, 2.6vw, 28px);
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  [aria-pressed="true"] {
    background: white;
    color: #1c2a3f;
    box-shadow: 0 1px 3px rgba(27, 46, 75, 0.12), 0 4px 10px rgba(27, 46, 75, 0.04);

    svg {
      color: var(--blue);
    }
  }
`;

const columns = css`
  display: grid;
  grid-template-columns: minmax(0, 1fr) repeat(3, var(--count-width));
  column-gap: var(--gap);
  align-items: center;
  text-align: center;
  padding-right: 5px;

`;

export const TopicHeading = styled.div`
  ${columns}
  padding-left: calc(var(--row-padding) + var(--edit-size) + var(--gap) + 1px);

  @media (max-width: 520px) {
    padding-left: var(--row-padding);
  }
  padding-bottom: 12px;
  color: #8590a1;
  font-size: clamp(10px, 1.6vw, 15px);
  font-weight: 700;
  letter-spacing: 0.025em;
  text-transform: uppercase;

  span:first-child {
    text-align: left;
  }
`;

export const TopicList = styled.ul`
  flex: 1;
  overflow-y: auto;
  margin: 0;
  padding: 0;
  list-style: none;
`;

const pulse = keyframes`
  0%, 66.67%, 100% { transform: scale(1); }
  33.33% { transform: scale(1.7); }
`;

export const LoadingDots = styled.li`
  position: sticky;
  top: 50%;
  z-index: 2;
  height: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  pointer-events: none;

  span {
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: var(--blue);
    box-shadow: 0 0 0 2px white;
  }

  @media (prefers-reduced-motion: no-preference) {
    span { animation: ${pulse} 1.2s ease-in-out infinite; }
    span:first-child { animation-delay: -0.4s; }
    span:last-child { animation-delay: 0.4s; }
  }
`;

export const TopicRow = styled.li`
  position: relative;
  ${columns}
  grid-template-columns: var(--edit-size) minmax(0, 1fr) repeat(3, var(--count-width));
  min-height: clamp(68px, 10vw, 104px);
  box-sizing: border-box;
  padding-block: 12px;
  padding-left: var(--row-padding);
  padding-right: 4px;
  border: 1px solid #d7dce3;
  border-radius: clamp(16px, 2.4vw, 26px);
  background: #fbfcfe;
  font-size: clamp(18px, 2.8vw, 29px);
  font-weight: 500;

  a {
    color: inherit;
    text-decoration: none;
  }

  /* Extend the link over the counts and padding. The pencil stays above it. */
  a::after {
    content: "";
    position: absolute;
    inset: 0;
    border-radius: clamp(16px, 2.4vw, 26px);
  }

  &:has(a:hover), &:has(a:focus-visible) {
    border-color: var(--blue);
    background: #f0f5fb;
  }

  & + & {
    margin-top: clamp(8px, 1.3vw, 14px);
  }

  @media (max-width: 520px) {
    grid-template-columns: minmax(0, 1fr) repeat(3, var(--count-width));
    row-gap: 4px;

    button { grid-row: span 2; }
    span:first-of-type { grid-column: 2 / -1; }
  }

  span:first-of-type {
    font-size: clamp(15px, 2.5vw, 26px);
    font-weight: 600;
    overflow-wrap: anywhere;
    text-align: left;
  }

  span:nth-of-type(2) { color: #aeb6c1; }
  span:nth-of-type(3) { color: #93a6bc; }

  strong {
    color: #353c47;
    font-weight: 600;
  }
`;

export const EditButton = styled.button`
  position: relative;
  z-index: 1;
  &:enabled {
    cursor: pointer;
  }

  &:disabled {
    color: #788493;
    background: #e6e9ee;
  }

  &:enabled:hover, &:focus-visible {
    border-color: var(--blue);
    background: #e5eef9;
  }

  display: grid;
  place-items: center;
  width: var(--edit-size);
  aspect-ratio: 1;
  border: 1px solid #d3deeb;
  border-radius: 50%;
  color: var(--blue);
  background: #f0f5fb;

  svg {
    width: 52%;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
`;

export const AddTopicButton = styled.button`
  align-self: flex-end;
  min-width: clamp(164px, 25vw, 258px);
  min-height: clamp(46px, 6vw, 58px);
  margin-top: clamp(12px, 1.6vh, 22px);
  border: 0;
  border-radius: 999px;
  background: var(--blue);
  color: white;
  font-size: clamp(16px, 2vw, 19px);
  font-weight: 700;

  &:enabled {
    cursor: pointer;
  }

  &:disabled {
    background: #e6e9ee;
    color: #788493;
  }
`;

export const DiscardTopicButton = styled(AddTopicButton)`
  &:enabled {
    border: 1px solid #e3c3c0;
    background: #f8e9e7;
    color: #a45b57;
  }

  &:enabled:hover, &:focus-visible {
    border-color: #a45b57;
    background: #f5e4e2;
  }
`;

export const TopicActions = styled.div`
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
  margin-top: clamp(20px, 3vh, 30px);

  ${AddTopicButton} {
    margin: 0;
    width: clamp(164px, 25vw, 258px);
    min-width: 0;
    padding-inline: 8px;
  }

  ${AddTopicButton}:only-child {
    margin-left: auto;
  }

  @media (max-width: 440px) {
    gap: 8px;
    ${AddTopicButton} { font-size: 15px; }
  }
`;

export const Dialog = styled.dialog`
  -webkit-user-select: none;
  user-select: none;
  --space: clamp(20px, 4.25vw, 46px);
  box-sizing: border-box;
  width: min(938px, 92vw);
  max-height: 92dvh;
  padding: var(--space);
  border: 1px solid #ced5df;
  border-radius: clamp(22px, 3.4vw, 36px);
  background: white;
  color: inherit;
  box-shadow: 0 30px 80px rgb(37 49 66 / 20%);

  &::backdrop {
    background: rgb(31 40 54 / 20%);
    backdrop-filter: blur(2px);
  }

  form:not([hidden]) {
    display: flex;
    flex-direction: column;
  }

  ${CloseButton} {
    position: absolute;
    top: calc(var(--space) - 6px);
    right: calc(var(--space) - 6px);
    width: clamp(44px, 5.4vw, 58px);
    margin: 0;
    color: #17191e;
  }

  h2 {
    margin: 0;
    padding-right: 52px;
    font-size: clamp(24px, 4vw, 40px);
    letter-spacing: -0.018em;
    line-height: 1.15;
  }

  label {
    margin: clamp(18px, 3vh, 30px) 0 10px;
    font-size: clamp(17px, 2.2vw, 22px);
    font-weight: 600;
  }

  label span {
    color: #748196;
    font-size: clamp(15px, 1.8vw, 18px);
    font-weight: 400;
  }

  input, textarea {
    -webkit-user-select: text;
    user-select: text;
    box-sizing: border-box;
    width: 100%;
    padding: clamp(12px, 1.6vw, 16px) clamp(14px, 2vw, 20px);
    border: 1px solid #d7dce3;
    border-radius: 18px;
    background: #fbfcfe;
    color: inherit;
    font: inherit;
    font-size: clamp(16px, 2.1vw, 21px);
    line-height: 1.45;

    &::placeholder { color: #748196; }

    &:focus {
      outline: 3px solid rgb(63 111 174 / 14%);
      border-color: var(--blue);
    }
  }

  textarea {
    resize: vertical;
  }

  [role="alert"] {
    color: #a45b57;
    margin: 16px 0 0;
  }

  #discard-reason {
    font-size: 15px;
  }

  [role="status"] {
    margin: 24px 0 0;
    color: #525f73;
    line-height: 1.5;
    overflow-wrap: anywhere;
  }
`;

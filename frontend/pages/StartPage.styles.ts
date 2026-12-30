import { Link } from "react-router";
import styled, { css, keyframes } from "styled-components";

const orbit = keyframes`
  to {
    transform: translate(-50%, -50%) rotate(calc(var(--angle) + 1turn)) translateY(calc(-1 * var(--radius))) rotate(calc(-1 * var(--angle) - 1turn));
  }
`;

export const StartLayout = styled.main`
  --radius: clamp(118px, min(31vw, 16.85svh), 244px);
  --diameter: calc(var(--radius) * 0.475);
  position: relative;
  min-height: max(660px, 100svh);
  text-align: center;

  /* Keep the orbit mounted so it resumes at the same angle. */
  &[inert] {
    visibility: hidden;
    position: absolute;
    inset: 0;
    min-height: 0;
    overflow: hidden;
    --orbit-state: paused;
  }
`;

const centeredText = css`
  position: absolute;
  inset-inline: 5%;
  margin: 0;
  transform: translateY(-50%);
`;

export const Slogan = styled.h1`
  ${centeredText}
  top: 14%;
  font-size: clamp(23px, min(5.8vw, 3.2svh), 45px);
  letter-spacing: -0.027em;
  line-height: 1.15;
`;

export const Prompt = styled.p`
  ${centeredText}
  top: 74%;
  color: #303342;
  font-size: clamp(18px, 2.1svh, 30px);
  font-weight: 500;
  line-height: 1.35;
`;

export const LanguageSelector = styled.nav`
  position: absolute;
  top: 46%;
  left: 50%;
  display: grid;
  place-items: center;

  &:focus-within,
  &:has(a:hover) {
    --orbit-state: paused;
  }
`;

export const LanguageOption = styled(Link)<{ $angle: number; $active: boolean }>`
  --angle: ${({ $angle }) => $angle}turn;
  grid-area: 1 / 1;
  display: grid;
  width: var(--diameter);
  height: var(--diameter);
  place-items: center;
  border-radius: 50%;
  text-decoration: none;
  transform: translate(-50%, -50%) rotate(var(--angle)) translateY(calc(-1 * var(--radius))) rotate(calc(-1 * var(--angle)));

  @media (prefers-reduced-motion: no-preference) {
    animation: ${orbit} 180s linear infinite;
    animation-play-state: var(--orbit-state, running);
  }

  svg {
    display: block;
    clip-path: circle(46.875%);
    width: 96.5%;
    opacity: ${({ $active }) => ($active ? 1 : 0.6)};
  }

  &:hover svg,
  &:focus-visible svg {
    opacity: 1;
  }

  ${({ $active }) => $active && css`
    box-shadow: 0 0 0 3px #3f6fae;
  `}

  &:focus-visible {
    outline: 4px solid rgba(63, 111, 174, 0.28);
    outline-offset: 7px;
  }
`;

export const LanguageName = styled.span`
  position: absolute;
  top: calc(100% + 0.5em);
  left: 50%;
  transform: translateX(-50%);
  color: #6b7280;
  font-size: clamp(12px, calc(var(--radius) / 15.25), 16px);
  line-height: 1.25;
`;

export const Footer = styled.footer`
  position: absolute;
  right: 7.5%;
  bottom: 6.5%;
  color: #6b7280;
  font-size: clamp(14px, 1.52svh, 22px);
  line-height: 1.28;
  text-align: right;

  p {
    margin: 0;
  }
`;

import styled from "styled-components";
import type { LanguageCode } from "../data/languages";

const CloseButton = styled.button`
  border: 0;
  background: transparent;
  cursor: pointer;
  padding: 0;
  position: absolute;
  top: clamp(16px, 7vh, 100px);
  right: clamp(16px, 10vw, 108px);
  display: grid;
  place-items: center;
  width: clamp(44px, 6.6vw, 72px);
  aspect-ratio: 1;
  color: #050505;
`;

type TopicPageProps = {
  language: LanguageCode;
  onClose: () => void;
};

export default function TopicPage({ language, onClose }: TopicPageProps) {
  return (
    <main lang={language}>
      <CloseButton type="button" onClick={onClose} aria-label="Return to the Start Page" lang="en">
        <svg viewBox="0 0 56 56" width="78%" aria-hidden="true">
          <path d="M10 10L46 46M46 10L10 46" stroke="currentColor" strokeWidth="7" strokeLinecap="round" />
        </svg>
      </CloseButton>
    </main>
  );
}

import { useLayoutEffect, useState } from "react";
import { languages, type LanguageCode } from "../data/languages";
import {
  Footer,
  LanguageName,
  LanguageOption,
  LanguageSelector,
  Prompt,
  Slogan,
  StartLayout,
} from "./StartPage.styles";

type StartPageProps = {
  selectedLanguage?: LanguageCode;
};

export default function StartPage({ selectedLanguage }: StartPageProps) {
  const visible = !selectedLanguage;
  // An index lets us cycle through the flags without looking up the language code on every step.
  const [activeIndex, setActiveIndex] = useState(() =>
    selectedLanguage ? languages.findIndex(({ code }) => code === selectedLanguage) : 0
  );
  const [isHovered, setIsHovered] = useState(false);
  const active = languages[activeIndex];

  useLayoutEffect(() => {
    if (!visible || isHovered) return;

    const timer = setTimeout(() => {
      setActiveIndex((activeIndex + 1) % languages.length);
    }, 4000);
    return () => clearTimeout(timer);
  }, [visible, isHovered, activeIndex]);

  return (
    <StartLayout inert={!visible}>
      <Slogan lang={active.code}>{active.slogan}</Slogan>

      <LanguageSelector aria-labelledby="language-prompt">
        {languages.map(({ code, name, flag }, index) => (
          <LanguageOption
            key={code}
            $active={index === activeIndex}
            $angle={index / languages.length}
            to={`?language=${code}`}
            state={{ fromStart: true }}
            lang={code}
            onClick={event => {
              if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
              setActiveIndex(index);
              setIsHovered(false);
            }}
            onMouseEnter={() => {
              setActiveIndex(index);
              setIsHovered(true);
            }}
            onMouseLeave={() => setIsHovered(false)}
          >
            <svg viewBox="0 0 64 64" aria-hidden="true">{flag}</svg>
            <LanguageName>{name}</LanguageName>
          </LanguageOption>
        ))}
      </LanguageSelector>

      <Prompt id="language-prompt">Choose a language to get started.</Prompt>

      <Footer>
        <p>A project by Andras Szemes</p>
        <p>buy me a coffee if you like it</p>
      </Footer>
    </StartLayout>
  );
}

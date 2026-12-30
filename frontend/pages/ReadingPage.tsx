import { useLocation, useNavigate, useSearchParams } from "react-router";
import type { ReadingScope } from "../api/readings";
import { useArticle } from "../hooks/useReadings";
import CloseIcon from "../icons/CloseIcon";
import { CloseButton, Header, TopicLayout } from "./TopicPage.styles";
import { ReadingText } from "./LibraryPage.styles";

type ReadingPageProps = ReadingScope & { id: string };

export default function ReadingPage({ language, topicId, id }: ReadingPageProps) {
  const [params, setParams] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const { data: article, failed } = useArticle({ language, topicId }, id);

  function closeReading() {
    if (state?.fromLibrary) {
      navigate(-1);
    } else {
      const next = new URLSearchParams(params);
      next.delete("reading");
      setParams(next, { replace: true });
    }
  }

  return (
    <TopicLayout lang="en">
      <Header>
        <h1 lang={language}>{article?.title ?? "Reading"}</h1>
        <CloseButton type="button" aria-label="Return to the Reading Library" onClick={closeReading}>
          <CloseIcon />
        </CloseButton>
        {article && <p>{article.level}</p>}
      </Header>
      {failed ? <p role="alert">This reading could not be opened.</p>
        : article ? <ReadingText lang={language}>{article.text}</ReadingText>
        : <p role="status">Loading reading…</p>}
    </TopicLayout>
  );
}

import { useLocation, useNavigate, useSearchParams } from "react-router";
import { GlobalStyle } from "./GlobalStyle";
import { languages } from "./data/languages";
import StartPage from "./pages/StartPage";
import TopicPage from "./pages/TopicPage";

export default function App() {
  const [params] = useSearchParams();
  const { state } = useLocation();
  const navigate = useNavigate();
  const code = params.get("language");
  const language = languages.find(item => item.code === code)?.code;

  function closeTopics() {
    if (state?.fromStart) {
      navigate(-1);
    } else {
      navigate({ search: "" }, { replace: true });
    }
  }

  return (
    <>
      <GlobalStyle />
      <StartPage selectedLanguage={language} />
      {language && <TopicPage language={language} onClose={closeTopics} />}
    </>
  );
}

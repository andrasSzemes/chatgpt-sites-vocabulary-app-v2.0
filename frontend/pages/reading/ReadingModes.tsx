import HighlightIcon from "../../icons/HighlightIcon";
import TranslateIcon from "../../icons/TranslateIcon";
import { ModeSwitch } from "../ReadingPage.styles";

export type ReadingMode = "translate" | "highlight";

type ReadingModesProps = {
  mode: ReadingMode;
  onChange: (mode: ReadingMode) => void;
};

export default function ReadingModes({ mode, onChange }: ReadingModesProps) {
  return (
    <ModeSwitch role="radiogroup" aria-label="Reading mode" aria-describedby="reading-hint">
      <label>
        <input
          type="radio"
          name="mode"
          checked={mode === "translate"}
          onChange={() => onChange("translate")}
        />
        <span><TranslateIcon /> Translate</span>
      </label>
      <label>
        <input
          type="radio"
          name="mode"
          checked={mode === "highlight"}
          onChange={() => onChange("highlight")}
        />
        <span><HighlightIcon /> Highlight</span>
      </label>
    </ModeSwitch>
  );
}

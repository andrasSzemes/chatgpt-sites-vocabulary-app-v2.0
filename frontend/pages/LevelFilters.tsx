import { levels, type Level } from "../data/levels";
import { Filters } from "./LibraryPage.styles";

type LevelFiltersProps = {
  item: "reading" | "card";
  rows: { level: Level | null }[];
  selected: Level[];
  onToggle: (level: Level) => void;
};

export default function LevelFilters({ item, rows, selected, onToggle }: LevelFiltersProps) {
  return (
    <Filters role="group" aria-label={`Filter ${item}s by difficulty level`}>
      {levels.map(level => {
        const count = rows.filter(row => row.level === level).length;
        return (
          <button
            key={level}
            type="button"
            aria-pressed={selected.includes(level)}
            aria-label={`${level}, ${count} available ${item}${count === 1 ? "" : "s"}`}
            onClick={() => onToggle(level)}
          >
            {level}
            {count > 0 && <span>{count}</span>}
          </button>
        );
      })}
    </Filters>
  );
}

export type ReadingSelection = {
  start: number;
  end: number;
  expression: string;
};

export type Highlight = ReadingSelection & {
  card_id: string;
  created_at: number;
};

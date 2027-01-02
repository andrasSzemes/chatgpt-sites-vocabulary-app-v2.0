export type TextSelection = {
  start: number;
  end: number;
  expression: string;
};

export type Highlight = TextSelection & {
  card_id: string;
  created_at: number;
};

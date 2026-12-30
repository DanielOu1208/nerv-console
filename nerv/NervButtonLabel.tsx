export function NervButtonLabel({
  kanji,
  word,
}: {
  readonly kanji: string;
  readonly word: string;
}) {
  return (
    <span aria-hidden className="nerv-button-label">
      <span className="nerv-kanji">{kanji}</span>
      <span className="nerv-label">{word}</span>
    </span>
  );
}

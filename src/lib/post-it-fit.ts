/**
 * How many post-its the side column can show without cutting any off. The
 * notes wrap into rows of equal-sized cards, and the first slot always holds
 * the "Create new post-it" card. When some notes don't fit, the column also
 * keeps `moreLinkHeight` free at the bottom for the "+N more" link.
 */
export function fitPostItCount({
  width,
  height,
  cardWidth,
  cardHeight,
  gap,
  moreLinkHeight,
  postItCount,
}: {
  width: number;
  height: number;
  cardWidth: number;
  cardHeight: number;
  gap: number;
  moreLinkHeight: number;
  postItCount: number;
}) {
  const perRow = Math.max(1, Math.floor((width + gap) / (cardWidth + gap)));
  const notesThatFit = (space: number) =>
    Math.max(0, perRow * Math.floor((space + gap) / (cardHeight + gap)) - 1);

  if (postItCount <= notesThatFit(height)) return postItCount;
  return notesThatFit(height - moreLinkHeight);
}

/** Text helpers shared by the website and the admin (highlighted and underlined phrases). */

/** Text cut into runs, flagging the runs that are one of `phrases` (e.g. underlined phrases). */
export function splitPhrases(text: string, phrases: readonly string[]) {
  const marks = new Array<boolean>(text.length).fill(false);
  for (const p of phrases) {
    let at = p ? text.indexOf(p) : -1;
    while (at >= 0) {
      marks.fill(true, at, at + p.length);
      at = text.indexOf(p, at + p.length);
    }
  }
  const runs: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) {
    const last = runs[runs.length - 1];
    if (last && last.hit === marks[i]) last.text += text[i];
    else runs.push({ text: text[i], hit: marks[i] });
  }
  return runs;
}

/** Text as words, flagging the ones inside a highlighted phrase (the content's `highlights` lists). */
export function markWords(text: string, highlights: readonly string[]) {
  const marks = new Array<boolean>(text.length).fill(false);
  for (const h of highlights) {
    let at = h ? text.indexOf(h) : -1;
    while (at >= 0) {
      marks.fill(true, at, at + h.length);
      at = text.indexOf(h, at + h.length);
    }
  }
  let pos = 0;
  return text.split(" ").map((w) => {
    const hi = marks[pos];
    pos += w.length + 1;
    return { w, hi };
  });
}

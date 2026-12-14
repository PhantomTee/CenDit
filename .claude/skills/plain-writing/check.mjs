// Flags signs of AI writing (after Wikipedia:Signs of AI writing) in text files.
//   node .claude/skills/plain-writing/check.mjs README.md video/src/narration.json
// Exit code 1 when anything is found, so it can gate a commit.
import { readFileSync } from "node:fs";

const RULES = [
  ["puffery", /\b(plays? an? (crucial|pivotal|vital|key|significant) role|is a testament|stands as a|serves as a (reminder|testament)|marks? a (pivotal|key|turning)|reflects? broader|evolving landscape|setting the stage|indelible mark|deeply rooted|focal point|key turning point)\b/i],
  ["-ing tail", /,\s+(highlighting|underscoring|emphasizing|ensuring|reflecting|symbolizing|contributing to|fostering|showcasing|cultivating|encompassing|enhancing)\b/i],
  ["ai vocabulary", /\b(additionally|align(s|ed)? with|boasts?|bolster(ed|s)?|crucial|delve|deep dive|enduring|enhanc(e|es|ed|ing)|foster(s|ed|ing)?|garner(s|ed)?|interplay|intricate|intricacies|landscape|leverag(e|es|ed|ing)|meticulous(ly)?|multifaceted|pivotal|robust|seamless(ly)?|showcas(e|es|ed|ing)|tapestry|testament|underscor(e|es|ed|ing)|valuable|vibrant|quietly|universally)\b/i],
  ["copula dodge", /\b(serves as|stands as|functions as|operates as)\b/i],
  ["negative parallelism", /\b(not (just|only|merely) [^.]{1,60}\b(but|it's|it is)\b|it'?s not [^.]{1,40}, it'?s|rather than)\b/i],
  ["vague attribution", /\b(experts (say|argue|note)|observers (have )?(note|cite)|industry reports|some critics|is associated with|in connection with)\b/i],
  ["formula ending", /\b(despite (these|its|the) challenges|in conclusion|future outlook|in summary)\b/i],
  ["chatbot talk", /\b(certainly!|i hope this helps|let me know|would you like|feel free to)\b|(^|[.!?:]\s+)here is a\b/i],
  ["overclaim", /\b(revolutionary|game[- ]chang(ing|er)|cutting[- ]edge|unlocks?|empowers?|next[- ]level|supercharge)\b/i],
  ["em dash", /—/],
  ["curly quote", /[“”‘’]/],
  ["emoji", /\p{Extended_Pictographic}/u],
  ["label-colon bullet", /^\s*[-*]\s+\*\*[^*]+\*\*:/],
];

const titleCase = (line) => {
  const m = line.match(/^#{1,6}\s+(.+)$/);
  if (!m) return false;
  const words = m[1].replace(/`[^`]*`/g, "").split(/\s+/).filter((w) => /^[A-Za-z]{4,}$/.test(w));
  return words.length >= 3 && words.slice(1).every((w) => /^[A-Z]/.test(w));
};

let hits = 0;
for (const file of process.argv.slice(2)) {
  const lines = readFileSync(file, "utf8").split(/\r?\n/);
  let inCode = false;
  lines.forEach((line, i) => {
    if (/^\s*```/.test(line)) inCode = !inCode;
    if (inCode) return;
    const found = RULES.filter(([, re]) => re.test(line)).map(([name]) => name);
    if (titleCase(line)) found.push("title case heading");
    for (const name of found) {
      hits++;
      console.log(`${file}:${i + 1}  [${name}]  ${line.trim().slice(0, 110)}`);
    }
  });
}
console.log(hits ? `\n${hits} hit(s). Rewrite each by hand; see SKILL.md.` : "Clean.");
process.exit(hits ? 1 : 0);

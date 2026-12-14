---
name: plain-writing
description: Write or review human-facing text (README, product copy, video narration, posts) so it reads like a person wrote it. Based on Wikipedia's "Signs of AI writing" field guide. Use before publishing any copy for Pegasus, and run the checker on the file.
---

# Plain writing

Source: [Wikipedia:Signs of AI writing](https://en.wikipedia.org/wiki/Wikipedia:Signs_of_AI_writing), WikiProject AI Cleanup, read 14 Dec 2026. The guide describes patterns, not rules. Fixing the surface pattern is not enough: the real problem is usually vague or padded content underneath. Fix the content first.

## How to use it

1. Write the text for one reader doing one job (a judge reading the README, a viewer of the film).
2. Run the checker: `node .claude/skills/plain-writing/check.mjs <file> [more files]`. It prints each hit with its line and the pattern it matched.
3. Rewrite every hit by hand using the fixes below. Do not swap a flagged word for a synonym: say the specific thing instead.
4. Read it aloud once. Cut anything a friend would not say.

## The patterns and what to do instead

**1. Puffing up importance.** Phrases like "plays a crucial role", "is a testament to", "marks a pivotal moment", "reflects broader trends", "evolving landscape", "setting the stage for". The text gets louder while saying less.
Fix: state the concrete fact. "Pegasus shows who holds NVDA" beats "Pegasus plays a pivotal role in market transparency".

**2. "-ing" tails that add fake analysis.** "..., highlighting the importance of X", "..., ensuring Y", "..., underscoring Z", "contributing to", "fostering".
Fix: delete the tail. If it held a real claim, make it its own sentence with a number.

**3. AI vocabulary.** Additionally (to open a sentence), align with, boasts, bolstered, crucial, delve, deep dive, emphasizing, enduring, enhance, foster, garner, highlight (verb), interplay, intricate, key (as filler), landscape (abstract), leverage, meticulous, multifaceted, pivotal, robust, seamless, showcase, tapestry, testament, underscore (verb), valuable, vibrant. Newer models lean on: clearer, dependable, echoed, matters, practical, prioritize, quietly, steady, universally.
Fix: one of these may be fine; several together are the tell. Use the plain word ("has", "shows", "uses") or cut.

**4. Dodging "is" and "has".** "serves as", "stands as", "functions as", "represents", "features", "offers", "boasts".
Fix: "Pegasus is", "the card has".

**5. Negative parallelisms.** "Not just X, but Y", "It's not X, it's Y", "Y rather than X", "no X, no Y, just Z".
Fix: say Y. The reader never thought X.

**6. Rule of three.** Lists of exactly three adjectives or phrases, added to sound complete ("fast, simple, and powerful").
Fix: keep the items that carry information. Two is fine. One is often better.

**7. Vague attribution and connection.** "Experts say", "observers note", "industry reports", "is associated with", "in connection with".
Fix: name the source or drop the claim. State the relationship directly.

**8. Formula endings.** "Despite these challenges...", "Future outlook", a closing paragraph that sums up what was just said, "In conclusion".
Fix: end on the last useful fact or instruction.

**9. Chatbot talk left in.** "Certainly!", "I hope this helps", "Let me know", "Here is a...", "Would you like".
Fix: delete.

**10. Formatting tells.** Title Case Headings, bold sprinkled through prose, inline-header bullet lists ("**Speed**: it is fast"), emoji at the start of headings or bullets, curly quotes, em dashes.
Fix: sentence case headings, bold only for UI labels a reader must find, plain sentences over label-colon bullets, straight quotes. This project also bans em dashes in human-facing text.

**11. Overclaiming.** "Revolutionary", "game-changing", "cutting-edge", "unlocks", "empowers", "next-level".
Fix: show the number or the screen that would make the reader think it.

## Project rules that sit on top

- No em dashes anywhere a person reads.
- Never present sample data as live, or our computations as Centaur fields.
- Never claim financial advice, guaranteed returns or a complete trading record.
- Short sentences. Everyday words. Second person ("you") for instructions.

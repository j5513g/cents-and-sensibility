# Step 6 results (December 22, 2026)

Chat model `gemini-3.5-flash-lite` (backup `gemini-3.1-flash-lite`), embeddings `gemini-embedding-001`. Library: 30 official pages, 229 passages.

| Check | Result |
| --- | --- |
| Search ranks the expected article first | 18 / 18 |
| Assistant cites the expected article | 18 / 18 |
| Answers from the library of official pages (Roth IRA, minimum wage, FDIC, balance transfer fee, spam texts, free credit report) | 6 / 6 |
| Other article answers (follow-ups, tutor mode, "ask about this article") | 6 / 6 |
| Declines personal advice | 4 / 4 |
| No answer when off topic or not covered | 3 / 3 |
| Link-only pages shown when they fit, and not when off topic (Pell Grants, FAFSA, dog poem) | 3 / 3 |
| Pages in light and dark, desktop and mobile: contrast, sideways scroll, errors | 52 / 52 (before the library change) |

## Long questions and the Rewrite button (January 1, 2027)

| Check | Result |
| --- | --- |
| Long, chatty questions as students type them (`npm run eval:ask -- long`) | 12 / 12 |
| The same after the Rewrite button (`-- long-rewrite`) | 12 / 12 |
| Original questions after these changes | 19 / 19 and 18 / 18 |

A student reported "I'm a high school student so I don't have any rent or loans... how should I go about creating my budget?" getting no answer. Search matched the budget article well (0.72), and the failure couldn't be reproduced in 17 tries, so it was Gemini occasionally declining. Changes:

- **Rewrite button** in the chat: Gemini turns the message into one clear question, keeping details about the student's situation. It goes back in the box for the student to edit or undo; nothing is sent until they press Ask. On the test set it kept the meaning every time, didn't soften the stock-picking request, and left the off-topic message unchanged.
- **Borderline matches:** when no article passage reaches 0.58, the two closest down to 0.50 still go to Gemini, which must cite them or say it can't answer.
- **Personal situation isn't personal advice:** the prompt now says that describing your own situation while asking how something works gets an answer.
- **Library answers:** while testing, "What is a Roth IRA?" started getting no answer 5 times in 6. When the library clearly wins, Gemini was also given article passages that only mention IRAs in passing, and declined. Those passages are now left out in that case (5 / 5 after the fix).

## Do the citations match?

The 18 article answers were read against the articles, by Claude rather than a person, and the cited article supports each one. Answers can vary between runs, so spot-check before relying on one.

## How articles stay first

Library passages are offered only when the library matches the question clearly better than the articles do (`LIBRARY_MARGIN` in `server/ask.ts`). On these questions, the gap was at most 0.054 for article questions and at least 0.10 for outside ones. A prompt rule alone wasn't enough: "How do I start making a budget?" was answered from consumer.gov instead of the budget article. The 0.08 margin was set from these 24 questions, so rerun `npm run eval:ask` after adding articles or library pages.

## Link-only pages

Pages that block automated access are matched by a description we write, never by their content. A link shows when the question's similarity to that description is 0.68 or more. On the test questions, matching pages scored at least 0.686 and unrelated ones at most 0.652. The FAFSA question first expected an article answer. The article only says to file the FAFSA each year, so "no answer plus the FAFSA link" is the right reply, and the test was corrected.

## Fixed along the way

- "Avalanche or snowball?" was declined as personal advice. Comparing general methods now gets an answer.
- The CFPB "Credit card key terms" link in the credit article went to the CFPB homepage. It now points to the page's new address.

## Known limits

- studentaid.gov blocks automated access, so its pages are link-only (`content/further-reading.yaml`): a Pell Grants question gets "I couldn't find an answer" plus a link to the official Pell Grants page.
- Investopedia's robots.txt forbids use for AI and datasets, so it's link-only too.
- Gemini's free tier allows 15 chat requests a minute per model. `npm run eval:ask` spaces questions about 4.5 seconds apart.

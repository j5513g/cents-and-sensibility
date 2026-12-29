# Cents & Sensibility: project description

**Live site:** https://cents-and-sensibility.webflow.io/
**Code:** https://github.com/j5513g/hackathon-project

## Problem and target users

Most students finish school without being taught how money works. Whether someone learns about credit scores, student loans, paychecks or investing depends on their school, their family, or luck. When students look things up on their own, they find information that is scattered, full of jargon, or written to sell them a credit card, a loan or an app. General-purpose AI chatbots sound confident, but they can make things up and rarely show where an answer came from. A wrong answer about a loan or a tax form can cost a student real money.

**Target users:** high school and college students making their first money decisions: a first paycheck, a first credit card, choosing student loans, or deciding whether to start investing. Teachers and parents can also use it as a trusted place to send students.

## What I built

Cents & Sensibility is a free website with plain-language answers to students' money questions, where every answer is backed by an official source.

- **Six short articles**, one per topic: budgeting and saving, credit and debt, student money, earning and taxes, investing, and scams. Each one cites .gov sources.
- **Tools that show the numbers:**
  - a compound interest calculator;
  - a loan payment calculator;
  - side-by-side comparisons (credit vs. debit, federal vs. private loans, saving vs. investing).
- **Search** that only returns articles containing your words, with the matches highlighted.
- **An AI assistant** with two modes. **Answer** responds with citations. **Tutor** explains one idea, then asks a question to check that you understood it.
- **No accounts, no ads, nothing to buy.** Chat history stays in the student's own browser. The site has a dark mode, and every page was checked for readable contrast on desktop and mobile.

## Technical approach and how I used AI

**Stack:**
- **Site:** React and TypeScript, built with Vite.
- **API:** a Cloudflare Worker (plain fetch handlers), hosted on Webflow Cloud.
- **Database:** Supabase Postgres with the pgvector extension, read over HTTPS through Supabase's Data API.
- **AI models:** Google Gemini, for embeddings and chat.
- **Hosting:** Webflow Cloud serves the site and the API from one worker.

**The assistant uses retrieval-augmented generation (RAG).** It doesn't answer from what the model happens to remember. Instead, it searches a fixed set of trusted text and has Gemini answer only from what it finds:

1. **Indexing, done ahead of time.**
   - The articles and about 30 official pages are split into passages. These pages are every source the articles cite, plus pages from IRS, CFPB, FTC, FDIC, Investor.gov and similar sites.
   - Each passage is turned into an embedding (a list of numbers that captures its meaning) with Gemini and stored in the database.
   - Only allowlisted .gov and .edu sites are collected, and the collector follows each site's robots.txt rules.
2. **Hybrid search.** Each question is matched two ways: by meaning, using vector similarity, and by exact words, using full-text search. The two rankings are combined into one list.
3. **Articles first, enforced in code.**
   - The assistant uses passages from outside pages only when they match the question clearly better than my articles do.
   - Answers from those pages are labeled "Outside the site" and link to the original page.
   - I set the threshold from test questions, after finding that a prompt instruction alone wasn't reliable.
4. **Structured, cited answers.** Gemini returns structured data: the answer, which passages it used, and whether it answered at all. The site turns this into numbered citations, source links and article cards. If nothing relevant is found, the assistant says so rather than guessing.
5. **Safety limits.**
   - It declines personal financial, tax or investment advice ("Should I put my $3,000 into one stock?") and gives general facts instead.
   - Every answer carries a disclaimer.
   - Sites that block automated access, such as studentaid.gov, are never scraped. Students just get a link to the official page, matched using a short description I wrote of it.

**Testing.**

| Check | Result |
| --- | --- |
| Search ranks the right article first | 18 / 18 |
| Assistant cites the right article | 18 / 18 |
| Answers questions the articles don't cover from the official-page library | 6 / 6 |
| Declines personal advice | 4 / 4 |
| Says "no answer" for off-topic or uncovered questions | 3 / 3 |

Each article answer's citation was also checked against the article. All of these checks can be rerun from the repo. Details are in [eval-results.md](eval-results.md).

**AI in development.** I also used an AI coding assistant (Claude Code) to help write and test the code, while making the content, design and product decisions myself.

## Real-world impact

- **Equal access.** Any student with a phone gets the same clear, trustworthy explanations, whatever school they attend or whoever happens to be around to teach them.
- **Trust you can check.** Every claim links to an official source, so students learn where good money information lives, not just what it says.
- **Learning, not just answers.** Tutor mode and the calculators help students understand ideas like compound interest and loan costs, not just look them up.
- **Protection from bad advice.** The assistant won't push products or make risky decisions for students. The scams article and the FTC pages help them spot and report fraud.
- **Room to grow.** New articles and official pages can be added by editing a file and rerunning one command. The plan is to add more personal finance resources and an Instagram account posting daily tips that link back to the site.

## Built during the hackathon

This is a new project, started from scratch during the hackathon on December 19, 2026. I built all of it during the event:

- the six articles and the content style guide;
- the site, design and calculators;
- the search and the AI assistant;
- the official-source library;
- the testing;
- the deployment.

No earlier codebase was reused. The commit history on GitHub shows the full progression.

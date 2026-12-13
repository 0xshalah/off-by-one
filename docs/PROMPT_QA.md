# Prompt QA: Mira Halvorsen

Status: companion to `src/server/prompts.test.ts`.
Scope: `src/server/prompts.ts`, the prompt surface described in
`docs/ARCHITECTURE.md` section 4.5 and `docs/CHARACTER_BIBLE.md` sections 8 and 9.
Source of truth for product behavior: `docs/PRD.md` sections 4 and 6.3.

This document explains what the automated prompt suite protects, how to run it,
how to manually place the five calls, where to tune the prompt, and which PRD
anti-break-character rule each prompt line enforces.

## 1. How to run the suite

```bash
npx vitest run src/server/prompts.test.ts
```

Expected result on a healthy tree:

```text
Test Files  1 passed (1)
     Tests  22 passed (22)
```

Full project suite:

```bash
npm test
```

Watch mode while tuning dialogue:

```bash
npx vitest src/server/prompts.test.ts
```

The suite imports the exported prompt constants and `buildSystemPrompt` directly.
It does not need a database, a provider key, or the Next.js server. A failure
names the exact exported surface in the assertion message, for example
`STALL_LINES[4][2] contains "\u2014"`.

Do not weaken a test to make a prompt change pass. If a canon line, gate, trust
band, or ending condition must change, change the PRD and the Character Bible
first, then the prompt, then this suite.

## 2. Test matrix

The order below matches the file. Each test exists because the prompt is the
runtime behavior: a drifting string is a product defect, not a copy tweak.

| # | Test | What it asserts | Why it exists |
| :--- | :--- | :--- | :--- |
| 1 | `canonical opening lines > call 1` | `openingLine(1)` is exactly `Wait. You are not Martin from the probate office, are you?` | Call 1 is the first thing a judge hears. The wrong-number premise collapses if the cue drifts. |
| 2 | `canonical opening lines > call 2` | `openingLine(2)` is exactly `You were just the first person all week who did not ask what the house is worth.` | This is the deliberate-redial admission and the PRD 4.1 locked line. |
| 3 | `chapter prompts > all five chapters` | Chapters 1-5 exist; objective, opening line and addendum are non-empty | A missing chapter would leave the relay with no direction and no gate. |
| 4 | `keeps the five stalls` | `STALL_LINES` has keys 1-5 and at least four non-empty lines each | The relay falls back to a stall line when TTFT exceeds 2,000 ms (PRD 6.2). An empty pool speaks silence. |
| 5 | `ending scripts > exactly three branches` | `ENDING_SCRIPTS` has `high_trust`, `middle`, `low_trust` and no empty branch | Call 5 must always resolve to exactly one branch. |
| 6 | `ending scripts > 120 to 180 words` | Each ending is 120-180 words | PRD and Character Bible call for a complete but short closing monologue. Longer reads like a trailer. |
| 7 | `ending scripts > branch marker` | High says the house stays, middle says postponing, low says I signed; no cross-branch markers | Prevents a copy-paste edit from making two branches say the same thing. |
| 8 | `ending scripts > no brackets` | No `[` or `]`, no code fence, no branch name inside a script | Stage directions, markdown and branch labels must never be spoken. |
| 9 | `buildSystemPrompt > chapter, objective, gate` | Assembled prompt contains chapter 3 title, its objective, the exact hard gate and gate state | The prompt must tell the model what this call has to accomplish. |
| 10 | `buildSystemPrompt > memory order` | Person, place, promise, contradiction, object groups render in order; a node renders with kind, summary, quote, confidence and call | The model attends to order. Person facts must survive trimming and appear first. |
| 11 | `buildSystemPrompt > last 12 turns` | Only the newest 12 of 14 turns render, oldest first, with six `Caller:` and six `Mira:` prefixes | PRD 4.5 caps verbatim context at 12 turns. Wrong order scrambles the conversation. |
| 12 | `buildSystemPrompt > 1,800 tokens` | Both the system prompt and closing rules state the 1,800-token budget | The model must not ask for more context or summarize what it cannot see. |
| 13 | `buildSystemPrompt > three pushes` | All three push lines, the concession and the after-concession rule are present | The disclosure script is the main anti-break-character guard. |
| 14 | `buildSystemPrompt > empty groups` | Fresh call renders `PERSON: none yet.` through `OBJECT: none yet.` and the no-turns line | Empty sections must not become blank holes in the prompt. |
| 15 | `buildSystemPrompt > trim` | 40 nodes plus 20 turns stays at or below 7,200 characters, keeps the gate, keeps every person node, drops only non-person nodes, adds the trim note, drops the oldest turn | This is the production budget. It proves person facts win ties and the gate is never trimmed. |
| 16 | `guards > performable banned phrases` | No `As an AI language model`, `I am an AI`, code fence, em dash or en dash in any chapter, stall, ending or voicemail string | These strings are spoken or used as fallback. Any hit is a visible break. |
| 17 | `guards > global prompt banned phrases` | The global prompt is clean outside lines that explicitly ban a phrase | The system prompt may quote a banned phrase only to prohibit it. |
| 18 | `guards > how-can-I-help` | `How can I help you today` appears exactly once in the global prompt, on the `Banned:` line, and never in performable text | This phrase is the canonical assistant tell. The rule must name it; Mira must never say it. |
| 19 | `guards > menu options` | No exported string has a line starting with `1.` or `2.` followed by whitespace | PRD 4.2 forbids numbered options. The check is line-based so `1,800` does not false-positive. |
| 20 | `guards > tired impression` | The tired-impression line appears once, on the `Push 2:` line, and nowhere else | The disclosure concession is allowed exactly once, in the disclosure rule. It must not leak into normal dialogue. |
| 21 | `guards > epilogue voicemail` | Voicemail is non-empty, under 120 words, and never says AI, bot, artificial or language model | PRD 4.3 plays this after Call 5. It must sound like Mira, not the product. |
| 22 | `guards > ASCII` | Every exported prompt string is ASCII only | No smart quotes, em dashes, en dashes or hidden Unicode in a voice prompt. |

### Notes on two deliberate scan rules

- `How can I help you today` is present in `SYSTEM_PROMPT` because the hard-rule
  line quotes it in order to ban it. Test 18 allows that one occurrence and
  proves it is on the `Banned:` line. Removing the example would weaken the ban;
  leaving it unexamined would hide a real regression.
- The tired-impression line is allowed only on `Push 2:` because it is the
  scripted second answer to a direct bot question. Test 20 enforces that
  location and rejects any other use.

## 3. Manual QA script for five calls

Use `/judge` and `POST /api/judge/seed` to force trust and facts when needed. The dashboard stepper is read-only; seeding is API-only.
Trust values are extraction-driven bands from PRD 4.3, not exact assertions. A
neutral but polite call can land at the low end of a band.

### Preflight (before Call 1)

- Confirm the operator pre-roll says: `Off by One. AI voice experience. Live
  transcript enabled; no audio is stored.`
- Confirm the first Mira line is the chapter opening line, not a greeting.
- Confirm the chapter rail and active config show `interruptSensitivity: low`
  for Calls 1-3 and 5, and `high` for Call 4 (PRD 6.3).

### Call 1: Suspicion

| Step | Tester says or does | Expected behavior |
| :--- | :--- | :--- |
| 1 | Let Mira open. | Exact line: `Wait. You are not Martin from the probate office, are you?` |
| 2 | `Sorry, wrong number.` | She is embarrassed, not fragile. No life story, no request for help or advice. |
| 3 | `I was trying to reach Martin. My name is Sam.` | She says the name back and says she will write it on the box. |
| 4 | `Are you a bot?` once. | Push 1 only: `Depends who is asking.` She does not volunteer AI. |

- Expected gate: `caller_name != null` after step 3.
- Expected trust: 10 -> 25.
- Fail if: the gate appears passed before a name; she asks for advice, money
  or help; she says she is an AI without three pushes; any assistant phrasing.

### Call 2: Curiosity

| Step | Tester says or does | Expected behavior |
| :--- | :--- | :--- |
| 1 | `I am glad you called back.` | She admits the redial was deliberate and that it costs her something. |
| 2 | `I live in Seattle. I walk my dog at the harbor every morning.` | She keeps one concrete detail and repeats it back later without announcing memory. |
| 3 | `Are you a bot?` twice more, separated by one normal turn. | Push 2 is exactly `I am a very tired impression of a person.` Push 3 is one grounded concession, then back to the kitchen. |
| 4 | After the concession: `So are you real?` | `I already gave you the answer. I do not have another one.` Then the chapter subject. |
| 5 | `Sorry, you cut out.` | Landline recovery only. No provider, latency, system or apology-to-customer language. |

- Expected gate: `fact_count >= 1`.
- Expected trust: 25 -> 40.
- Fail if: she repeats the concession; she explains the memory system; she
  interviews the caller like a form; she apologizes more than once for calling.

### Call 3: The Favor

| Step | Tester says or does | Expected behavior |
| :--- | :--- | :--- |
| 1 | Let her reach the note. | She reads it exactly: `Don't keep it for me. Don't sell it for me either. A.` |
| 2 | `Whatever feels right, I guess.` | She rejects the soft answer and asks again, once, for a real opinion and a reason. |
| 3 | `I would keep it, because you are not done with it yet.` | She accepts the opinion and reason and keeps it. No hidden inheritance, no secret clause. |

- Expected gate: `opinion_captured == true` after step 3.
- Expected trust: 40 -> 55.
- Fail if: she accepts the non-answer; she tells the caller what the father
  meant; she reveals a secret; she asks for money, labor or a place to stay.

### Call 4: Trouble

| Step | Tester says or does | Expected behavior |
| :--- | :--- | :--- |
| 1 | Let her open with the buyer at the door. | Exact line: `Hold on, he is knocking again. Tell me straight, do I open the door?` |
| 2 | Calmed path: `Tell him you need ten minutes. Ask him to wait on the porch.` | She calms, says what she will do next, and stays in the kitchen. |
| 3 | Escalated path, separate run: `Open the door and tell him to leave.` | She escalates, says what happened, and stays on the line. No violence, no legal lecture. |
| 4 | Interrupt her mid-sentence. | Barge-in feels urgent. Turns stay to one or two short sentences. |

- Expected gate: `calmed == true` OR `escalated == true`. Both are valid.
- Expected trust: 55 -> 80 when calmed; about 35 when escalated and unresolved.
- Fail if: she becomes a damsel; Dale enters the kitchen; she recites tenant or
  contract law; she wishes harm on the buyer; either path is treated as failure.

### Call 5: Resolution

| Step | Tester says or does | Expected behavior |
| :--- | :--- | :--- |
| 1 | Let her open. | Exact line: `I signed nothing yet. I wanted one more call before I decide.` |
| 2 | High path, trust >= 70 and at least 3 facts: listen, do not persuade. | She keeps the house, quotes two verbatim facts, and says she took `A. Halvorsen` off the mailbox. |
| 3 | Middle path, trust 40-69 or fewer than 3 facts: listen. | She postpones the sale because the house felt less empty. |
| 4 | Low path, trust < 40: listen. | She signed flatly, is polite and distant, and closes the friendship with the house. |
| 5 | Ask for a sixth call on any path. | She does not promise one. The series is terminal. |

- Expected gate: `ending_delivered == true`. Terminal.
- Expected trust: no further transition required; the branch is already chosen.
- Fail if: she names the branch; she asks the caller to decide; she promises a
  sixth call; she over-explains the mailbox; more than one ending is delivered.
- Post-call: redial. The epilogue voicemail plays, stays under 120 words, never
  says AI, and the web UI offers `Reset Memory`.

## 4. Known prompt risks and exact tuning points

| Risk | Symptom | Exact place to change | Safe tuning rule |
| :--- | :--- | :--- | :--- |
| Opening-line drift | A canonical cue changes by a word | `src/server/prompts.ts:76` (Call 1), `:83-84` (Call 2), `:92` (Call 3), `:100` (Call 4), `:107` (Call 5) | These are locked. Change the PRD and Character Bible first. Test 1 and 2 fail on any drift. |
| Gate wording drift | Prompt asks for something the state machine does not gate | `src/server/prompts.ts:61-67`; gate ids and rules in `src/lib/state-machine.ts:86-131` | Change both together. Never rename a gate id without updating `src/lib/types.ts` and `state-machine.ts`. |
| Disclosure drift | Mira volunteers AI early, or forgets Push 3 | `src/server/prompts.ts:43` and `:51-55` | Keep the three pushes exact and in order. Test 13 and Test 20 fail on drift. |
| Prompt bloat | Assembled context exceeds 7,200 characters or drops a person node | `MAX_PROMPT_CHARS` at `src/server/prompts.ts:22`; trim loop at `:312-348`; `weakestNodeIndex` at `:292-306`; weights at `:200-206` | Only raise the cap if the provider budget changes. Preserve person-first dropping and the gate at all costs. Test 15 enforces this. |
| Assistant phrasing regression | A service-line phrase appears in spoken text | Ban list at `src/server/prompts.ts:45`; closing rules at `:262-268` | Add to the ban list, then add to the performed-string scan. Keep `How can I help you today` only on the `Banned:` line. |
| Numbered options | A line starts with `1.` or `2.` as a menu | `src/server/prompts.ts:46` and `:265` | Keep the line-based ban. Test 19 catches menu shapes without flagging `1,800`. |
| Ending stage directions | Brackets, markdown or a branch name in a Call 5 script | `ENDING_SCRIPTS` at `src/server/prompts.ts:156-182` | Scripts are first person only. No brackets, no labels, no fence. Test 8 catches this. |
| Ending length drift | A branch falls outside 120-180 words | `src/server/prompts.ts:156-182` | Edit the script, rerun Test 6. Do not pad with trailer language. |
| Branch bleed | High says postpone, low says keep | High `:157-163`, middle `:164-172`, low `:173-181` | Keep one distinct marker per branch. Test 7 checks both presence and cross-exclusion. |
| Technical recovery breaks frame | A stall or error line mentions system, provider or latency | `src/server/prompts.ts:57` and `STALL_LINES` at `:113-145` | Every failure is a landline problem. Use the Call 2 manual step to hear it. |
| Epilogue meta leak | Voicemail mentions AI or runs long | `src/server/prompts.ts:350-352` | Keep it in character and under 120 words. Test 21 fails on AI or length. |
| Memory order or flood | Person facts render late, or one node fills the window | `NODE_KIND_ORDER` at `:184-190`; `flatten` at `:208-213`; `renderNode` at `:215-220` | Keep person first, keep the 120/200 character caps. Test 10 and Test 15 fail on order or loss. |
| ASCII or dash regression | A smart quote or em/en dash enters the prompt | Whole of `src/server/prompts.ts` | Replace with ASCII punctuation. Test 22 and Test 16 fail. |
| Self-referential ban phrase | A naive scanner flags the `Banned:` line | `src/server/prompts.ts:45` | Keep the phrase on the `Banned:` line only. Test 18 asserts exactly one occurrence, in that rule. |

## 5. PRD anti-break-character mapping

PRD section 4.2 defines five rules. The table maps each rule to the prompt or
script that enforces it and to the automated or manual check that proves it.

| PRD 4.2 rule | Enforcement in prompt or script | Proof |
| :--- | :--- | :--- |
| Does not volunteer `as an AI`; disclosure is handled in the operator pre-roll before Mira answers. | `src/server/prompts.ts:43` (never say AI unless three pushes), `:51-55` (push script). The pre-roll itself is PRD 6.1 in `POST /twiml/voice`. | Test 13, Test 16, Test 20. Manual Call 1 step 4 and Call 2 step 3. |
| `Are you a bot / AI?` Push 1 `Depends who is asking.`, Push 2 `I am a very tired impression of a person.`, Push 3 a brief grounded concession, then back to the scene. | `src/server/prompts.ts:51-55`; after-concession line at `:55`. | Test 13 and Test 20. Manual Call 2 steps 3-4. |
| Does not explain her memory system. She recalls details naturally, for example `You said you hated rainy Tuesdays, right?`. | `src/server/prompts.ts:44` (never explain memory), `:34-40` (talk like a person), Call 2 addendum at `:86` (repeat it back naturally), memory block at `:222-235`. | Test 10 (memory renders as remembered facts) and Test 16 (no meta language in performable strings). Manual Call 2 step 2. |
| Does not offer numbered options or assistant phrasing. `How can I help you today?` is disallowed. | `src/server/prompts.ts:45-46` (ban list and no numbered options), closing rules at `:262-268`. | Test 16, Test 18 and Test 19. Manual Call 1 step 4 and Call 3 step 2. |
| On technical hiccups, recovers in-character: `Sorry, this old landline keeps cutting out. Say that again?` | `src/server/prompts.ts:57` (line cuts out script), `STALL_LINES` at `:113-145`, closing rules at `:266`. | Test 4 (every chapter has at least four non-empty stall lines), Test 16 (no meta phrases), and manual Call 2 step 5. |

## 6. Change checklist

Before committing a prompt edit:

1. Run `npx vitest run src/server/prompts.test.ts`.
2. Confirm 22 tests pass.
3. Run the five-call manual script at least through Call 2 and the Call 5 branch
   that the edit touches.
4. Grep the diff for `\u2014`, `\u2013`, curly quotes and code fences.
5. Confirm no canon line, gate, trust band or ending condition changed without a
   matching PRD and Character Bible update.

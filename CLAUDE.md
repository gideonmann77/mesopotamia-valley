# WORKFLOW

This project uses the "absurdly high level language" programming paradigm. The documentation
in `docs/` *is* the program, written in natural language. Code is merely a rendering
of those documents—a compiled artifact. If the documentation is sufficiently detailed, the
code should be negligibly different each time it is rendered.

**`docs/` is always right. `src/` is always derived.** When the documentation and the code
disagree, the code is wrong. Never modify `docs/` to match `src/` — always modify `src/`
to match `docs/`. If the agent discovers a conflict during implementation, it must:
1. Change the code in `src/` to conform to `docs/`.
2. **File a GitHub issue** (`gh issue create`) describing the discrepancy, so the operator
   is aware of it and it is tracked where the rest of the work is tracked. See
   [Filing Issues](#filing-issues) for what belongs in one.

## Filing Issues

Findings that need the operator's attention are filed as **GitHub issues**
(`gh issue create`), not written into the repo. An issue is visible, assignable,
closable, and lives where the rest of the work is tracked; a file buried under
`plans/<change>/` is discoverable only by someone who already knows to look for
it, and it goes stale the moment the change merges.

File an issue when you find:

- a discrepancy between `docs/` and `src/` (you fixed `src/`, but `docs/` may be
  what is actually wrong);
- a missing, ambiguous, or contradictory specification;
- a gap in a validation workflow — especially one that let a real defect pass;
- a bug you are **not** fixing in this change, or one you worked around in a
  one-off way.

A good issue states, in this order:

1. **The symptom** — what was observed, with the actual command and output.
   Paste the real error, not a paraphrase.
2. **The cause** — the specific file and line, and *why* it behaves that way.
   If you could not determine the cause, say so explicitly and list what you
   ruled out; an honest "not identified" is far more useful than a guess
   presented as a diagnosis.
3. **Why it matters** — the consequence. If the answer is "nothing yet, but
   it would break X", say exactly that.
4. **A suggested fix**, if you have one. Mark it as a suggestion.

Two rules that matter more than the format:

- **Do not silently fix things outside the change you were asked to make.**
  File the issue instead, and say in your summary that you did. Scope creep
  hides in "while I was in there".
- **Never close an issue you cannot demonstrate is fixed.** Closing with
  evidence — the command, the new output — is part of the fix.

Reference the issue number in the commit that fixes it (`Closes #N`).

> **MANDATORY REMINDER**: Every plan MUST specify at least one validation workflow from
> `docs/`. A plan without a validation scenario is not a valid plan. See Step E.

## Startup

- **Read `docs/reference/devcontainer.md` first.** It describes the container environment (file paths, persistent storage, networking, available tools). Understanding the environment is a prerequisite for all other work.

## System

- Use `docs/` directory to store all specifications and reference materials.
- Use `plans/` directory to log change plans and track progress.

## Directory Structure

```
docs/                     # Static, lasting documentation (the "source of truth")
├── README.md             # Project overview, architecture, goals
├── reference/            # Permanent reference materials
│   ├── devcontainer.md   # Container environment guide (read on startup)
│   ├── standards.md      # Package management, coding standards, conventions
│   ├── web-style-guide.md    # Style guide: shared web visual language
│   └── surface-parity.md     # Style guide: CLI ↔ dashboard control parity
├── <element1>/           # Detailed specs for system element 1 (of n)
│   ├── README.md         # Requirements, interfaces, behavior
│   ├── <element1>.validation.md  # Manual validation workflow
│   └── experiment-summary.md    # Research-style abstract of experiment (if applicable)
├── <element2>/           # Detailed specs for system element 2 (of n)
│   ├── README.md         # Requirements, interfaces, behavior
│   └── nested/           # Subdirectories may also contain validation
│       └── <topic>.validation.md  # Validation files can appear anywhere in docs/

plans/                     # Change logs — one directory per change
├── <description>/        # Named by short description of the change
│   ├── README.md         # The plan (pre-impl) and summary (post-impl)
│   ├── validation-results.md  # Results of running docs/ validation workflows
│                         # (docs feedback is filed as GitHub issues, not a file)
├── progress.md           # Overall progress tracking

src/                      # Implementation (modified inline)
├── README.md             # Quickstart guide for human operators
```

## Directory Purposes

### `docs/` — Lasting Documentation (THE Source of Truth)

The `docs/` directory is the **sole source of truth** for what the system should do. Code in `src/` is a derived artifact — like a compiled binary. If you deleted `src/` entirely and re-implemented from `docs/`, the result should be functionally identical. These documents:

- Describe *what* to build, not *how* to build it
- Define requirements, interfaces, behaviors, and constraints
- Evolve slowly over the project lifetime
- Are written and maintained by the human operator
- **Always take precedence over code** — if `src/` contradicts `docs/`, fix `src/`

#### Validation Workflows (`*.validation.md`)

Validation workflows are stored in files matching the pattern `*.validation.md`. These files can appear anywhere within `docs/` — in element directories, subdirectories, or nested paths. Every `*.validation.md` file found anywhere under `docs/` is a validation workflow. The prefix describes what is being validated (e.g., `bin.validation.md`, `api.validation.md`).

These are **manual validation workflows** — step-by-step procedures that the agent executes itself to confirm the system is working end-to-end.

Validation workflows are **the most important artifact in the system**. They are the definitive answer to "does this actually work?" They take precedence over unit tests, integration tests, and any other automated checks. A passing test suite with a failing validation workflow means **the work is not done**.

Characteristics of validation workflows:
- Written as numbered step-by-step instructions a human (or agent) can follow
- Describe concrete actions: run this command, open this URL, check this output
- Include expected results for each step so pass/fail is unambiguous
- May require judgment calls (e.g. "the page loads without errors", "the output is reasonable")
- Are executed by the agent directly — not delegated to a test runner

**CRITICAL**: Every implementation plan MUST reference at least one validation workflow. A plan without a validation scenario is not a valid plan. The agent MUST execute the validation workflow(s) specified in the plan before considering work complete.

#### Experiment Summaries (`experiment-summary.md`)

Element directories that represent experiments may contain an `experiment-summary.md`. This file is a self-contained, single-paragraph summary written in the style of a research paper abstract. See [Experiment Summaries](#experiment-summaries) at the end of this document for format details and examples.

#### Future State Documents (`todo*.md`)

Files matching the pattern `todo*.md` anywhere in `docs/` describe **future operational system states** — planned configurations, deployments, or capabilities that are not yet implemented. These files are informational context, not implementation instructions. The agent must **never** implement changes based on a `todo*.md` file unless the operator explicitly requests it. They exist so the agent understands where the project is headed and can make decisions consistent with that direction.

### `plans/` — Change Log

The `plans/` directory contains detailed plans for each set of changes made to the codebase:

- Each change gets its own subdirectory: `plans/<short-description>/`
- The `plans/<short-description>/README.md` describes the plan (what to change, why, which files are affected, and **which validation workflow(s) to run**). After implementation, the same `README.md` is updated with a summary section recording the outcome: issues encountered, gaps found, missing dependencies, or other blockers. A plan is **not valid** without at least one validation scenario.
- `plans/<short-description>/validation-results.md` records the results of the validation run.
- **Docs feedback is filed as GitHub issues, not written to a file.** Whenever the agent discovers that `docs/` needs to be updated — constraints discovered during implementation, missing specifications, ambiguities, contradictions, edge cases not addressed, or suggestions for restructuring — it files a GitHub issue. See [Filing Issues](#filing-issues). **This is the only place for docs-level feedback.** Do not put docs feedback in the plan's `README.md` or anywhere else.
- **progress.md**: Summary of what has been accomplished and what remains

## Workflow Cycle

### 1. Documentation Phase

The human operator creates and refines documents in `docs/`. Documents describe *what* to build in natural language, with code snippets, pseudocode, example outputs, and test cases as supporting elements.

### 2. Plan Generation Phase

When the operator is ready to plan implementation, they instruct the agent: **"Generate implementation plan."**

The agent:

1. Reads all documents in `docs/`
2. Reviews the existing codebase and `plans/` history for context
3. Generates a plan that includes:
   - What changes to make and why
   - **Verification and Validation strategy**: For each change, what tests will be written and whether they are hardcoded (test runner) or LLM-verified (natural language specs requiring judgment or browser interaction)
   - **Validation scenario(s)**: The plan MUST specify at least one validation workflow from `docs/` that will be executed to confirm the changes work. A plan without a validation scenario is **not a valid plan** and must not be approved.
4. **Stops to present the plan for review**

### 3. Implementation Phase (Red/Green Test-Driven Development)

When the operator approves the plan, the agent implements using strict **Red/Green TDD**. Work proceeds in small, incremental cycles — not in large batches. Each cycle follows the Red → Green → Refactor pattern:

**The Red/Green TDD Cycle (repeat for each unit of behavior):**

1. **RED — Write one failing test.** Write a single test (or small, focused group of tests) for the next unit of behavior to implement. Tests fall into two categories:
   - **Hardcoded tests**: Standard software tests (unit, integration, etc.) that can be run by a test runner. These go in the appropriate test directory alongside the code.
   - **LLM-verified tests**: Tests that require judgment or browser interaction to evaluate (e.g. "the dashboard displays a summary table", "the error message is helpful"). These are written as natural-language test specs in `plans/<short-description>/verification.md`, designed to be executed by an LLM (e.g. via Playwright MCP or manual review).

   All tests should be derived from the requirements in `docs/`. **Run the test and confirm it fails (RED).** If the test passes before any implementation is written, either the test is wrong or the behavior already exists — investigate before proceeding. A test that has never been seen to fail proves nothing.

2. **GREEN — Write the minimum implementation to make the test pass.** Write only enough code to turn the failing test green — no more. Do not implement behavior that isn't covered by a test yet. If existing code in `src/` conflicts with what `docs/` specifies, the code is wrong — change it to match `docs/` and file a GitHub issue for the discrepancy (see [Filing Issues](#filing-issues)). **Run the test and confirm it passes (GREEN).**

3. **REFACTOR — Clean up while green.** With all tests passing, improve the code's structure, remove duplication, and clarify naming — without changing behavior. **Run all tests again to confirm nothing broke.**

**Then return to step 1 for the next unit of behavior.** Continue until all planned behavior is implemented and all tests pass.

**Key discipline:**
- Never write implementation code without a failing test that demands it.
- Never write more than one test cycle's worth of code before running tests.
- Every test must be seen RED before it is seen GREEN — this is non-negotiable.
- Keep cycles small: one function, one endpoint, one behavior per cycle.

**Step C.5 — Run validation workflows along the way (when practical).**

After each meaningful chunk of implementation, check whether any validation workflows (`*.validation.md` files) can now be executed. Running validation early catches integration issues before they compound. This step is encouraged but not blocking — the mandatory final validation happens in Step E.

**Step D — Write the quickstart guide.**

After all tests pass, create or update `src/README.md` with a quickstart guide for a human operator. This should include:

- Prerequisites (dependencies, environment setup)
- How to install/build the project
- How to run the application
- How to run the tests
- Basic usage examples

The guide should be concise and practical — enough for a human to go from zero to running the system without reading the full `docs/` directory.

**Step E — Run the plan's validation workflow(s).**

The agent MUST execute the validation workflow(s) specified in the plan. Every plan is required to have at least one validation scenario — this is what makes a plan valid. The agent:

1. **Executes** the validation workflow(s) listed in the plan, following every step in order.
2. **Records** the result of each step (pass/fail with details) in `plans/<short-description>/validation-results.md`. The validation results must also include:
   - **Manual steps**: Any ad-hoc commands or manual actions performed during validation (see Step F).
   - **Validation improvements**: Suggestions for changes to the validation scenario that would make it easier to run or more reliable.
   - **Additional scenarios**: Suggestions for additional validation scenarios that would improve coverage.
   - **Process improvements**: Any other ideas for improving the validation process.
3. **Fixes and re-runs** if any step fails. Do not proceed until all specified validation steps pass.
4. **Reports** the final validation status to the operator.

**A validation workflow only passes if it runs cleanly end-to-end with zero manual intervention.** If the agent had to run any ad-hoc commands, write temporary scripts, manually seed data, or perform any action not already built into the system, the validation is **not passing** — it is exposing a gap. The agent must close that gap (Step F) and re-run before validation can be considered complete.

It is not necessary to run every validation workflow in `docs/` — only the one(s) specified in the plan. However, every plan MUST specify at least one. If the agent encounters obstacles, it must flag this to the operator rather than silently skipping validation.

**Step F — Close validation gaps (REQUIRED BEFORE VALIDATION CAN PASS).**

During Step E, the agent may need to run ad-hoc commands or write temporary scripts to complete validation steps — things like seeding a database, starting a service, hitting an endpoint, or formatting output for inspection. **These ad-hoc steps mean validation has NOT passed.** The system must be self-sufficient enough that validation can be completed without any manual scaffolding.

The agent MUST:
1. **Track every ad-hoc command** run during validation that is not part of the existing codebase (e.g. one-off curl commands, manual data setup, temporary scripts).
2. **Incorporate** those ad-hoc steps into the actual system — as scripts, CLI commands, setup tasks, or whatever is appropriate per `docs/`. This is not a follow-up; it is part of completing the work.
3. **Re-run the full validation from scratch** to confirm it now passes cleanly without any manual intervention. This re-run is the one that counts — not the initial run that exposed gaps.
4. **Record** what was added and what gaps were found in `plans/<short-description>/validation-results.md`. This is the canonical place for all validation-related findings, including ad-hoc steps that were incorporated, gaps that were closed, and any remaining issues.

**The definition of "validation passes" is: a fresh agent with no prior context can execute every step of the plan's specified validation workflow(s), using only the commands and tools that ship with `src/`, with no ad-hoc steps, and every step succeeds.** Anything short of this means the work is incomplete.

After completing a change, the agent updates the plan's `README.md` with a summary section and writes the validation results:

```bash
# Update plans/<short-description>/README.md with a summary section appended to the plan
# Write plans/<short-description>/validation-results.md with results of all validation workflows
```

The summary section (appended to the plan's `README.md`) should include:
- **Outcome**: Whether the plan was completed successfully or partially
- **Issues encountered**: Any problems, missing dependencies, or blockers discovered during implementation
- **Gaps found**: Anything that was needed but not specified in `docs/` or the plan
- **Decisions**: Any notable implementation choices or trade-offs made during execution
- **Validation results**: Summary of validation workflows executed and their outcomes

### 4. Review Phase

The operator reviews the implementation. If changes are needed, the operator revises `docs/` and the cycle repeats.

## Experiment Summaries

When an element directory in `docs/` represents an experiment, it should contain an `experiment-summary.md` file at `docs/<experimentXX>/experiment-summary.md`.

### Format

The experiment summary is a **single paragraph** written in the style of a research paper abstract. It should be self-contained — a reader with no context should understand what was investigated, how, and what was found. Specifically, it should cover:

- **What was investigated** — the research question or hypothesis
- **Method** — what was built, tested, or measured (models used, dataset size, evaluation methodology)
- **Key quantitative results** — concrete numbers (accuracy, cost, latency, error rates, sample sizes)
- **Interpretation** — what the results mean, where the approach works and where it breaks down
- **Practical recommendation** (if applicable) — what to do given these findings

### Style guidelines

- One paragraph only — no headers, bullet points, or line breaks within the summary
- Dense with specifics: name the models, state the numbers, describe the failure modes
- Written in past tense for what was done, present tense for conclusions that hold
- No filler — every sentence should convey information

### Example

> We evaluated the invoice extraction capabilities of two Gemini models — gemini-2.0-flash and gemini-2.5-flash — using a synthetic round-trip methodology. Ten invoices of varying complexity (3 simple, 4 medium, 3 hard) were generated as images by gemini-2.5-flash-image from structured ground truth records, and then presented to each extraction model with a prompt requesting date, provider name, and total amount in JSON format. Both models achieved perfect accuracy on simple invoices. On the full set of ten, gemini-2.0-flash achieved 100% date accuracy, 90% provider accuracy, and 90% total amount accuracy, with 80% of invoices perfectly extracted across all three fields. Gemini-2.5-flash achieved 80% date accuracy, 100% provider accuracy, and 90% total amount accuracy, with a 70% perfect extraction rate. Errors were concentrated in the hard tier, where adversarial features — ambiguous date formats, European number notation, and multiple competing total labels — caused both models to fail on at least one field. These results suggest that current Gemini models are highly reliable for straightforward invoice extraction but remain susceptible to formatting ambiguity in dates and non-US number conventions.

# Assessment 10 — Git and change review

## Branch and pull request workflow

1. Update main: `git switch main && git pull --ff-only`.
2. Create a focused branch: `git switch -c feature/aXX-short-description`.
3. Keep one logical change per commit; use imperative commit messages.
4. Push and open a pull request. Never push directly to protected main for assessed work.
5. Require CI green, reviewer approval, resolved comments, and a linked assessment/evidence item before merge.

## Required review checklist

- [ ] Scope and acceptance criteria are stated.
- [ ] No secrets, real patient information, tokens, or production data are committed.
- [ ] Authorization is enforced server-side and tested for allowed and denied roles.
- [ ] Patient ownership/assignment and consent are checked at the data boundary.
- [ ] Inputs, pagination, errors, and audit events are reviewed.
- [ ] Database changes include a Prisma migration, backward-compatibility notes, and recovery plan.
- [ ] API contract, UI, tests, and docs are updated together.
- [ ] CI, dependency checks, and build pass.
- [ ] Rollback/recovery steps are documented.

## Clinical schema change sequence

Create migration locally with Prisma, inspect generated SQL, test upgrade against an empty database and a copy of synthetic test data, deploy to staging, verify, then promote. Prefer additive migrations first. Never manually edit production data to make a migration pass. Back up before destructive changes.

## GitHub repository settings

Configure branch protection/ruleset for `main`:
- Require pull requests before merging.
- Require one approval from a reviewer other than the PR author.
- Dismiss stale approvals when new commits are pushed.
- Require approval of the most recent reviewable push.
- Require the configured CI status checks.
- Require conversation resolution.
- Block force pushes and branch deletion.

These settings must be enabled in GitHub; a written policy alone does not enforce them.

## MediCore PR #1 evidence

- Pull request: https://github.com/Shan-2hub/MediCore/pull/1
- Focused branch: `assessment/a10-branch-protection-evidence`
- CI jobs configured: `api`, `frontend`, `analytics`, and `frontend-e2e`.
- The latest verified PR workflow completed successfully for all four jobs.
- The PR changes include the synthetic FHIR sandbox setup, Vitest exclusion of Playwright specs, and this assessment evidence document.

## Evidence still to capture before marking A10 complete

- Confirm the exact required status-check names are selected in the `main` branch protection rule.
- Obtain a genuine approval from a reviewer who is not the PR author (a second account owned by the same person is not independent review).
- Resolve all review conversations.
- Merge the pull request and record the resulting merge commit.

Do not mark the review requirement complete based only on an approval submitted from another account controlled by the PR author.

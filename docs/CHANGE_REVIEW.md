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
Configure branch protection/ruleset for main: require pull requests, one approval, status checks, conversation resolution, and block force pushes/deletions. These settings must be enabled in GitHub; a written policy alone does not enforce them.

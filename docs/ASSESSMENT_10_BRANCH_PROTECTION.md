# Assessment 10 — Branch protection evidence

## Main branch protection
The `main` branch is protected by a GitHub branch protection rule.

Configured repository controls (verify in GitHub Settings → Branches):
- Pull request required before merging
- At least one approving review required
- Stale approvals dismissed when new commits are pushed
- Most recent reviewable push requires approval
- Conversation resolution required
- Force pushes disabled
- Branch deletion disabled

## Status checks
Required status checks are intentionally pending configuration until the repository has a successful Actions run and the exact check names can be selected. Do not select guessed or unrelated checks.

## Review evidence still required
- A non-author collaborator must submit an approving review on a pull request.
- The pull request must show required checks passing once configured.
- Review conversations must be resolved before merge.

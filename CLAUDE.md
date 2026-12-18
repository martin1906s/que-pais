# CLAUDE.md

## Git

- Commit messages and PR titles/descriptions in **English**, using Conventional Commits (`feat:`, `fix:`, `ci:`, `chore:`, `docs:`…).
- **Never** add attribution lines: no `Co-Authored-By: Claude …` in commits and no `🤖 Generated with Claude Code` in PRs.
- Work on a branch and open a PR to `main`; never push directly to `main` (each merge triggers a release).
- Versioning is automatic on merge: patch by default, add `#minor` or `#major` to the PR title to bump more.

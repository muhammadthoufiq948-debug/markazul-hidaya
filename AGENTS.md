# Repository Rules

## Git Workflow: Always Push Completed Changes to `main`

- After completing any change in any conversation (code, configuration, documentation, or agent customizations), you MUST commit the changes and push them to `origin main` before finishing your final response.
- Follow the procedure in [git-push-main](.agents/skills/git-push-main/SKILL.md).
- Before committing, check `git status` to ensure no secrets (e.g., `.env`, `.env.local`) or unintended files are included, and run relevant verification if code was changed.
- Never force-push to `main`. If pushing fails due to remote changes or permissions, stop and report the error clearly.

---
name: git-push-main
description: >-
  Workflow for committing and pushing completed changes to the main branch.
  Use at the end of any conversation or task that modifies files in this
  repository so all completed changes are pushed to origin/main.
---

# Push Completed Changes to `main`

Every completed change made in this repository from any conversation must be committed and pushed to the `main` branch before concluding the task.

## Steps

1. **Inspect Working Tree & Branch**
   - Run `git status` and check the current branch with `git branch --show-current`.
   - Ensure you are on `main`. If on another branch, merge or apply the completed work onto `main` before pushing (do not leave completed work unpushed on a side branch unless explicitly asked).
   - Verify no sensitive files (such as `.env`, `.env.local`, or credentials) or unintended build artifacts are about to be staged.

2. **Verify Changes Before Commit**
   - If application code or configuration was modified, run the relevant check/build/test command first so broken code is not pushed to `main`.

3. **Stage and Commit**
   - Stage the intended changes (`git add <files>` or `git add -A` after verifying `git status`).
   - Commit with a clear, concise message describing the completed change:
     ```powershell
     git commit -m "<concise summary of the change>"
     ```

4. **Push to `origin main`**
   - Push the commit to `main`:
     ```powershell
     git push origin main
     ```
   - Never use `--force` or `--force-with-lease` on `main`. If the push is rejected (for example, `origin/main` is ahead), pull/rebase (`git pull --rebase origin main`), resolve any conflicts cleanly, re-verify, and push again—or report the block to the user if manual intervention is needed.

5. **Confirm Completion**
   - Run `git status` to confirm a clean working tree up to date with `origin/main`, and note the commit hash and push status in your final response.

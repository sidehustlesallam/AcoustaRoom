# Version tracking

This file records each released change to AcoustaRoom so a later version can be reversed.

## How to reverse

The version before this change is `main` at commit `84900bb` (`Add the 3D room view, treatment editing, and a Simplify toggle`).

If this change has been merged to `main`, reverse it with a revert of the merge commit:

```bash
git checkout main
git pull origin main
git revert -m 1 <merge-commit-sha>
git push origin main
```

If this change is still only on its pull request branch, do not merge it. Closing the pull request leaves `main` on the previous version.

To inspect the previous app without changing `main`:

```bash
git checkout 84900bb
npm install
npm run dev
```

To return to this version after inspecting the old commit, before it is merged:

```bash
git checkout cursor/acoustaroom-review-fixes-9e79
```

After it is merged, check out `main` instead. Record the merge commit in this file at that time, because a later revert uses that merge commit.

After a revert, GitHub Pages republishes `main` automatically.

## Current version

- Version: 0.2.0
- Base before this version: `84900bb`
- Branch: `cursor/acoustaroom-review-fixes-9e79`
- First implementation commit: `366728406ff9f9c2d95dd718d9141655d8ad47c9`
- This version is the tip of `cursor/acoustaroom-review-fixes-9e79`, including the follow-up commits on that branch

## What changed in 0.2.0

### Project safety
- Reset asks for confirmation and offers Save project first.
- Loading a project asks before replacing the current room, and shows success or error feedback.

### Room step
- First screen explains the four steps and gives the project name a visible field.
- Units use an m / ft control that shows the active unit.
- Imperial entry accepts feet and inches, such as `18 ft 6 in`.
- Dimension fields show the allowed range, and a notice appears if a value is limited.
- Add door and Add window ask the user to tap a wall.
- Size, shape, and surfaces are grouped, and Continue stays available at the bottom.
- Buttons and fields use a 44px minimum height.

### Treat step
- The 3D camera sits closer, with Zoom in, Zoom out, Reset view, and a colour legend.
- On a wide screen the actions and inspector sit beside the canvas.
- Auto-Optimize reports how many items were placed.
- Before and After keep the same labels.
- Echo results and bass-mode results are described separately.
- A render failure falls back to the same message as a missing WebGL context.

### Report
- Save, Load, Download list, Print, and a shopping-list jump sit at the top.
- The shopping list starts as a compact table. Explanations are collapsed.
- Export filenames include the project name and date.
- Speaker warnings are limited to the most important items and link back to the plan.
- Print output includes the project name and date, section page breaks, and each treatment explanation even when that section is collapsed on screen.
- The report opens with a short shopping summary of piece and kind counts.

### Simple view
- The header button reads Simple view: On or Off.
- Chart pitch labels use everyday names when Simple view is on.
- Bass summary text no longer says the bass is fine when notes bunch up.
- Simple view describes bass blend and bunched notes in words, without a bare frequency number.

### Infrastructure
- Pull requests run lint, unit tests, the production build, and a browser smoke test.
- The Pages deploy also runs lint.
- Acoustic reports are computed once per room change and reused.
- Treatment IDs stay stable when the same room is optimized again.
- Chart code loads only on the Report step.
- Unit tests cover length parsing, plain copy, stable treatment IDs, and project-file import checks.

## Previous version

- Version: 0.1.0
- Commit: `84900bb`
- Contents: 3D room view, treatment editing, and the first Simplify toggle.

# Releasing Better Chat Support

## Every release

Pushing a version tag deploys to WordPress.org (`.github/workflows/deploy.yml`).
CI does not build anything. It ships the committed files, minus `.distignore`.

1. **Bump the version first**, so the regenerated .pot and the zip name carry the new version
   (the deploy fails if any of the first three differs from the tag):
   - `messenger-chat-support.php` header `Version:`
   - `messenger-chat-support.php` `BETTER_CHAT_SUPPORT_VERSION`
   - `readme.txt` `Stable tag:` (plus a changelog entry)
   - `package.json` `version` (gulp names the zip from it)
2. **Build locally.**
   - React admin (only if `better-chat-support-admin/` changed): `cd better-chat-support-admin && yarn install && yarn build && cd ..`
   - Block (only if `src/Frontend/blocks/src/` changed): `cd src/Frontend/blocks && yarn install && yarn build && cd ../../..`
   - Live chat widget (only if `widget/` changed): `cd widget && yarn install && yarn test && yarn build && cd ..` (writes `src/Frontend/assets/widget/`)
   - Plugin assets and .pot: `yarn install && yarn build` (gulp)
3. **Stage everything, including new built files.** gulp's `build/` folder and zip are gitignored and not shipped.
   ```bash
   git add -A
   ```
4. **Release.** Commit on a release branch and push it. `main` only takes pull requests, and only when `php74` is green. Open a pull request into `main` titled `Release X.Y.Z`, and merge it with a commit message that starts with `Release `:

   ```bash
   gh pr merge <number> --merge --subject "Release X.Y.Z"
   ```

   Wait until `php74` is green on `main` too, then tag that commit (no `v` prefix). Only the repository owner can push tags. Pushing the tag starts the release:

   ```bash
   git switch main && git pull
   git tag X.Y.Z && git push origin X.Y.Z
   ```

5. Watch the Actions tab. The GitHub Release is created as a **draft**; publish it when ready.
   Confirm the release email if Release Confirmation is on.

Between releases, changes to `readme.txt` or `.wordpress-org/` (screenshots, banners, "Tested up to")
are pushed by `wporg-assets.yml`. It refuses to run if `main` has unreleased code, so release first.
Never change `Stable tag:` outside a release commit.

## This repository is public

Never commit customer details, passwords, server names, internal plans or private email addresses. Commit with GitHub's hidden `@users.noreply.github.com` address.

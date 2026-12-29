# Releasing Better Chat Support

## First release only

`deploy.yml` still has `dry-run: true`, so the first tag deploys nothing to WordPress.org.
Delete this section once the first release is live.

1. Follow the steps below up to pushing the tag.
2. Check the log (Actions → run → Deploy → expand Deploy to WordPress.org):
   - `Using .distignore`, with no `E170001`
   - no `D` lines
   - `M` only on files you expected to change
   - `A` for `vendor/composer/LICENSE`
   - `Dry run: Files not committed.` at the end
3. Turn off dry run:
   ```bash
   sed -i '' '/dry-run: true/d' .github/workflows/deploy.yml
   git add .github/workflows/deploy.yml
   git commit -m "Turn off deploy dry run"
   git push origin main
   ```
4. Delete the draft GitHub release, then re-tag, replacing `X` with the version:
   ```bash
   git tag -d X && git push origin :refs/tags/X && git tag X && git push origin X
   ```
5. The log should end with `Committed revision`. Check the plugin page on wordpress.org, then publish the draft release.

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
4. **Commit, tag (no `v` prefix) and push.** The commit message must start with `Release `:
   ```bash
   git commit -m "Release 2.6.2"
   git tag 2.6.2
   git push origin main --tags
   ```
5. Watch the Actions tab. The GitHub Release is created as a **draft**; publish it when ready.
   Confirm the release email if Release Confirmation is on.

Between releases, changes to `readme.txt` or `.wordpress-org/` (screenshots, banners, "Tested up to")
are pushed by `wporg-assets.yml`. It refuses to run if `main` has unreleased code, so release first.
Never change `Stable tag:` outside a release commit.

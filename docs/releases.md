# Publishing ktiler

Run both commands locally at the repository root. The desktop release and the
website deployment are independent. For website-only changes, skip the release.

## Publish a desktop release

Use Bun, Node.js 22.12 or newer, npm, Git, zip and the GitHub CLI. Run
`npm ci` and sign in with `gh auth login` as a repository administrator.
The release command checks [release immutability](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
in the [repository settings](https://github.com/jars/ktiler/settings).
Published release files and the tag are locked. Fix mistakes in a new version.

1. Set the same new version in `package.json`, `package-lock.json` and
   `kwin/metadata.json`. Use three numeric components, for example `0.1.63`.
2. Run `bun run deploy release --dry-run` for a local build, shell syntax check,
   package pin check and checksum list. This stays offline. The installer
   includes a build date, so a later build can have a different checksum.
3. Commit and push the changes to `jars/ktiler` on `master`. Leave the release
   tag for the command to create. Start from a clean checkout of that commit.
4. Run `bun run deploy release` and keep the terminal open until it finishes.

The command dispatches [Plasma compatibility](compatibility.md) on GitHub Actions.
It waits for the required tests to pass and checks the commit and the checksums
of that run’s `ktiler-release` artifact. It then submits only the generated
`install.sh` to [mlab’s public shell scanner](https://doc.mlab.sh/docs/mlab.sh/scans/shell-script).
The anonymous endpoint needs no API key. The report is public and can show
matched lines from the script. It flags shell patterns and does not certify
the installer or inspect the downloaded KWin package.

The command checks both the upload receipt and the public report against the
installer’s SHA-256 before publishing. The local GitHub CLI publishes the
following assets and checks their GitHub digests and the release’s immutable
status. Scheduled runs and manual test runs alone never publish a release.

- `install.sh` contains the setup wizard, tray helper and the versioned GitHub
  URL and SHA-256 of the branded package.
- `ktiler-branded.kwinscript` is the package downloaded by the installer.
- `ktiler.kwinscript` is the standalone package for KDE’s Install from File.
- `SHA256SUMS` covers all three files under their published names.

If publication is interrupted, check [GitHub Releases](https://github.com/jars/ktiler/releases)
for a draft or published tag before retrying. An mlab upload can already have
created a public report. A failure during the final GitHub check can happen
after publication.

## Deploy the website

Use the existing Wrangler OAuth login and set `KTILER_CLOUDFLARE_ACCOUNT_ID`
for the account hosting the `ktiler` Pages project. To sign in, run
`npx --yes wrangler@4.166.0 login`. Keep credentials outside the repository.

```sh
bun run deploy website --dry-run                  # Offline, example version and digest
bun run deploy website --version 0.1.63 --dry-run  # Check a published release without uploading
bun run deploy website                            # Publish using the latest stable GitHub release
bun run deploy website --version 0.1.63            # Pin this deployment to a specific release
```

The default resolves the latest stable release once per deployment. To stay on
an older release, pass its version on each website deploy. The website can
advance independently of the desktop code in your checkout. A real deployment
requires a published immutable release and a matching public mlab report.
There is no fallback to a local build.

The deploy command validates the GitHub assets, checksums and installer’s
package URL. It renders the same release links and verification command in
every language. Cloudflare Pages sends temporary redirects from `/install.sh`
and `/ktiler.kwinscript` to the corresponding versioned GitHub files. The
existing `curl -fsSL https://ktiler.org/install.sh | sh` command follows the
redirect. The site displays the installer’s SHA-256 below that command.
**Verify checksum** uses the same URL and prints the hash without
running the script.

```sh
curl -fsSL https://ktiler.org/install.sh | sha256sum
```

This checks one download. The install command fetches another copy. To run
the exact file you checked, save it in an empty folder with **Download installer**
and run `sha256sum install.sh` there. Once you’ve verified the checksum, run
`sh install.sh` in the same folder.

After the upload, the command verifies the public installer redirect and the
downloaded bytes. A failure here leaves the upload in place. Check Pages and
the live URL, then redeploy the intended version or roll back in Pages.

`bun run dev` checks the latest stable GitHub release once at startup using
the same verification as the website deploy. The terminal shows the selected
version. Both download links redirect to that release. Restart the dev server
to pick up a newer release.

If verification fails or takes longer than 12 seconds, the server warns and
falls back to local downloads without the checksum or report links.
`npm run build:site` always builds an offline preview with local downloads.

# Publishing ktiler

Run both commands locally at the repository root. The desktop release and the
website deployment are independent. For website-only changes, skip the release.

## Publish a desktop release

Use Bun, Node.js 22.12 or newer, npm, Git, zip and the GitHub CLI. Run
`npm ci` and sign in with `gh auth login` as a repository administrator.
The release command checks [release immutability](https://docs.github.com/en/code-security/concepts/supply-chain-security/immutable-releases)
in the [repository settings](https://github.com/jars/ktiler/settings).
Published release files and the tag are locked. Fix mistakes in a new version.

The installer and KWin use the same undated copyright credit. Keep the original
year in the bundled MIT license. A new calendar year alone requires no desktop
release. The website footer follows the visitor's local year, with the site
build year as a fallback when JavaScript is disabled.

For publishing and version-specific website checks, use the maintainer's
[VirusTotal AI Agent Token](https://ai.virustotal.com/skills/BASIC.md).
Follow the direct HTTP setup once. Keep the private `Authorization: Bearer`
header in `$XDG_CONFIG_HOME/vtai/auth.header` (by default
`~/.config/vtai/auth.header`) with permissions `0600`. Reuse that token
so interrupted submissions can be recovered. Local development and offline
dry runs need no token.

1. Set the same new version in `package.json`, `package-lock.json` and
   `kwin/metadata.json`. Use three numeric components, for example `0.1.63`.
2. Run `bun run deploy release --dry-run` for a local build, shell syntax check,
   package pin check and checksum list. This stays offline.
3. Commit and push the changes to `jars/ktiler` on `master`. Leave the release
   tag for the command to create. Start from a clean checkout of that commit.
4. Run `bun run deploy release` and keep the terminal open until it finishes.

The command dispatches [Plasma compatibility](compatibility.md) on GitHub Actions.
It waits for the required tests to pass and checks the commit and the checksums
of that run’s `ktiler-release` artifact. Only the tested `install.sh` goes
to the two public scanners.

- [mlab](https://doc.mlab.sh/docs/mlab.sh/scans/shell-script) accepts an
  anonymous submission and can display matched lines from the script.
- [VirusTotal](https://docs.virustotal.com/docs/vtai-overview) shares standard
  submissions with the security community and partners. The command looks up
  the installer by SHA-256, reuses an existing file report or receipt, and
  uploads the bytes only for an unknown file. Code Insight may add a summary.

The command checks that both reports match the installer’s SHA-256 and links
them in the release notes. Publication requires reports, without requiring
an AI verdict. Neither scan covers the downloaded KWin package or certifies
the installer. The local GitHub CLI publishes the
following assets and checks their GitHub digests and the release’s immutable
status. Scheduled runs and manual test runs alone never publish a release.

- `install.sh` contains the setup wizard, tray helper and the versioned GitHub
  URL and SHA-256 of the branded package.
- `ktiler-branded.kwinscript` is the package downloaded by the installer.
- `ktiler.kwinscript` is the standalone package for KDE’s Install from File.
- `SHA256SUMS` covers all three files under their published names.

If publication is interrupted, check [GitHub Releases](https://github.com/jars/ktiler/releases)
for a draft or published tag before retrying. Both scanners may already have
public reports. If the VirusTotal upload response was lost, retain the local
`dist/virustotal/<sha256>.attempt` marker. The next run for those bytes checks
the report and receipt before attempting an upload. If neither is available,
the marker prevents a duplicate submission. A failure during the final GitHub
check can happen after publication.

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
requires a published immutable release and matching mlab and VirusTotal file
reports. Website checks only read reports and never submit installer bytes.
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

`bun run dev` checks the latest stable GitHub release and mlab report once
at startup. It builds both scanner links from the verified SHA-256 and skips
the authenticated VirusTotal lookup. The terminal shows the selected version.
Both download links redirect to that release. Restart the dev server to pick
up a newer release.

If verification fails or takes longer than 12 seconds, the server warns and
falls back to local downloads without the checksum or report links.
`npm run build:site` always builds an offline preview with local downloads.

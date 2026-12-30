# Testing ktiler on different distributions

Open [Plasma compatibility](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
and select a run and distribution. The job summary includes the base image, Plasma,
KWin, Qt, KPackage and ktiler versions, plus checksums for the three release files.
The [README badges](../README.md#kde-packages-tested-on-wayland) use
[Shields check runs](https://shields.io/badges/git-hub-branch-check-runs)
filtered by job name on `master`.

[Help](https://ktiler.org/help/#compatibility) uses the same distribution names.
When the page loads, it requests the latest completed check on `master` from GitHub’s public [runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow)
and [jobs](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run)
APIs. The heading of each result shows the whole job, including unit and
configuration tests. The three rows show KWin and the two install paths.
Each card shows the date of the actual test and links to the original job, even
when the latest daily check reused its result. A missing or failed check never
counts as a pass. If GitHub rate-limits the requests, follow the GitHub Actions link.

## When the tests run

GitHub [schedules](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
the workflow daily at **8:00 p.m. Atlantic time** (`America/Halifax`),
including daylight saving time. GitHub runs the default branch and may queue
a run later than the scheduled time, particularly at the top of the hour.
Pushes and pull requests do not start runs. **Run workflow** in GitHub Actions
forces a full test, including when the hashes match. Manual runs never open PRs.

The planner checks for releases and resolves the Linux amd64 SHA-256 digest of
each container image without pulling its layers. A previous pass can be reused
only for the same branch, commit SHA, distribution and image digest.

- A change on `master` retests every target. A change to one image retests that
  target. A new target or a missing, failed or cancelled result also gets a run.
- The planner follows explicit reuse records through up to 14 completed runs.
  If history expires or GitHub cannot supply it, the tests run again. When the
  registry cannot provide a digest, a test by tag is attempted and never cached.
- If everything matches, the workflow skips packaging, artifact uploads and
  distro jobs. Release discovery still runs. A verified
  experimental result can still be used to retry an interrupted PR.

An image hash covers the base filesystem. Packages installed from external
repositories can change independently. Use a manual run to pick up a KDE update
when the base image hasn't changed. The [standard GitHub-hosted runners used here](https://docs.github.com/en/billing/concepts/product-billing/github-actions)
are free for public repositories.

## What a pass means

The [workflow](../.github/workflows/compatibility.yml) builds the installer
and both archives once. Every distribution verifies the checksums and runs each
suite as a regular user in a new offline container with a read-only checkout.
KWin runs with virtual outputs, its own home directory and a private D-Bus session.
The three KWin suites use the host's `/dev/udmabuf` when available. This lets
[KWin 6.8](https://invent.kde.org/plasma/kwin/-/blob/v6.8.4/src/core/gpumanager.cpp)
create a software rendering device without access to a physical GPU or desktop.

- **Node tests**, **Qt configuration** and **Installer suite** exercise the engine,
  site, native settings, translations, upgrades, cancellation and rollback. The
  installer suite uses controlled responses to exercise failures.
- **Native KWin** runs the instrumented [integration suite](../kwin/README.md#isolated-native-test)
  with real input events on two virtual outputs.
- **Terminal release** runs `sh dist/install.sh --local` through a pseudo-terminal
  immediately after KWin starts. The installer verifies its versioned archive,
  sets up shortcuts and the tray helper, and enables the script.
- **Direct archive** imports `dist/ktiler.kwinscript` with `kpackagetool6`
  before starting a clean session. It checks that the script starts disabled,
  then enables it through KConfig and KWin's scripting interface.

Both release checks verify the installed version and icon, then use a separate
observer to verify that the unmodified script tiles two Qt Wayland windows.
The containers use the distribution's KDE packages. They do not boot a Kubuntu
image, log in through SDDM, click through System Settings, exercise the public
download URL or test a physical GPU. A full desktop claim needs a separate
desktop test. The Kinoite check starts with the Fedora Kinoite filesystem and
adds build tools to a disposable image. It does not exercise boot, upgrades
or rollback on an Atomic Desktop. KDE neon runs both test helpers against its own
Qt and KF6 libraries. A separate Debian build stage compiles those two clients
so the test does not need to upgrade or install KDE packages in neon.

## Run one distribution locally

Use Linux x86-64 with Docker, Node 24, npm and zip. For KWin 6.8, check that
`test -c /dev/udmabuf` succeeds on the Docker host. A missing device can prevent
the compositor from starting and leave the installer's effects check unavailable.
From the checkout root, run

```sh
npm ci
npm run build:kwin
ci/build.sh debian:13-slim apt
(
    set -e
    for suite in versions unit branding installer kwin terminal direct
    do
        ci/run.sh ktiler-test "$suite"
    done
)
```

Use `ubuntu:26.04` or `ubuntu:26.10` for Ubuntu. Other families require their
own package recipe. For example, build Fedora with

```sh
ci/build.sh registry.fedoraproject.org/fedora:45 fedora
```

Run `GITHUB_EVENT_NAME=workflow_dispatch node ci/schedule.mjs` to see the exact
`image`, `recipe` and `digest` for each target. To pin a specific image, append
`@sha256:…` to the tag. Run one step with `ci/run.sh ktiler-test terminal`.
Rebuild the release after changing the installer or script. Rebuild the image
to pick up current packages.

## Release monitoring and promotion

[distributions.json](../ci/distributions.json) defines regular targets.
[distributions.mjs](../ci/distributions.mjs) maps families to approved registries
and package recipes. KDE neon User Edition, openSUSE Tumbleweed and Arch Linux
track rolling tags. Run `GITHUB_EVENT_NAME=workflow_dispatch node ci/matrix.mjs`
to preview release discovery without Docker or GitHub writes.

- The [Kubuntu image index](https://cdimage.ubuntu.com/kubuntu/releases/) must
  list an amd64 desktop beta or final ISO. Snapshot folders alone are ignored.
  New releases get an experimental Ubuntu package job. A missing Docker tag
  or broken package set can fail this job without blocking the regular matrix.
- [endoflife.date](https://endoflife.date/docs/api/v1/) supplies new releases
  and end-of-life reminders. New Debian, Fedora, Kinoite and openSUSE Leap
  releases get experimental jobs. Fedora and Kinoite share a release calendar
  and have separate container images. End-of-life notices appear as warnings
  and in the run summary. Verify vendor support dates before removing targets,
  especially for Kubuntu, whose support period can differ from Ubuntu's.
  A failed feed produces a warning while regular tests continue.

### Reviewing a new release

1. The planner adds new releases as experimental targets. Each trial prepares
   the proposed [matrix](../ci/distributions.json) and README badge in its own
   checkout, builds the website with deployment disabled, and runs the tests.
   The Help renderer uses the matrix to create cards and family notes for all
   12 languages. Generated pages stay out of Git.
2. Only scheduled runs on `jars/ktiler`'s `master` branch can open PRs.
   [The promotion job](../ci/promote.mjs) verifies the individual job, every
   required step, the commit and the image digest. It regenerates the two files
   from the tested commit, without downloading artifacts from the trial.
   A failed trial retries on the next run where the release is detected.
   An unresolved image tag can be tested but cannot qualify for a PR.
3. Review the PR's linked job, KDE versions, image and release information.
   Merging adds that release to the regular matrix for the next daily run.
   To test it sooner, run the workflow manually on `master`. Deploy the site
   as usual to publish the new Help card. No PR is approved or merged automatically.
4. An existing PR prevents another proposal for the same milestone, even after
   you close it. A Kubuntu final release gets a fresh test and can get its own
   PR after a declined beta. An open beta PR blocks a duplicate final PR.
   If you merge the beta, the same version is already tracked.

### One-time repository setup

In [Settings → Actions → General](https://github.com/jars/ktiler/settings/actions),
scroll to **Workflow permissions**. Keep **Read repository contents and packages
permissions** selected, check **Allow GitHub Actions to create and approve pull
requests**, then click **Save**. GitHub [combines these permissions in one
setting](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/enabling-features-for-your-repository/managing-github-actions-settings-for-a-repository#preventing-github-actions-from-creating-or-approving-pull-requests).
Only the promotion job requests write access. To get notifications, watch pull
requests in this repository. GitHub can [pause scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
after 60 days without activity in a public repository.

### Manual additions

For a new version of a tracked family, run the same generator in a clean
checkout. For example, to preview Debian 14 before it is tracked, run

```sh
TRIAL='{"family":"debian","version":"14"}' node ci/proposal.mjs
npm test
node scripts/deploy-site.mjs --dry-run
```

This edits `ci/distributions.json` and `README.md` locally. Review exceptions
in `renderChecks` and the localized notes in `help.compatibility.checks.notes`.
A new family requires a target mapping, a trusted image and package recipe,
version probes and a discovery source.

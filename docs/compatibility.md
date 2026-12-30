# Testing ktiler on different distributions

Open [Plasma compatibility](https://github.com/jars/ktiler/actions/workflows/compatibility.yml?query=branch%3Amaster)
and select a run and distribution. The job summary includes the base image, Plasma,
KWin, Qt, KPackage and ktiler versions, plus checksums for the three release files.
The [README badges](../README.md#kde-packages-tested-on-wayland) use
[Shields check runs](https://shields.io/badges/git-hub-branch-check-runs)
filtered by job name on `master`.

[Help](https://ktiler.org/help/#compatibility) uses the same distribution names.
Expanding the results requests the latest completed push, scheduled or manual run
on `master` from GitHub's public [runs](https://docs.github.com/en/rest/actions/workflow-runs#list-workflow-runs-for-a-workflow)
and [jobs](https://docs.github.com/en/rest/actions/workflow-jobs#list-jobs-for-a-workflow-run)
APIs. The heading of each result shows the whole job, including unit and
configuration tests. The three rows show KWin and the two install paths.
Missing or skipped checks have no passing result. If GitHub rate-limits the
requests, follow the GitHub Actions link.

## What a pass means

The [workflow](../.github/workflows/compatibility.yml) builds the installer
and both archives once. Every distribution verifies the checksums and runs each
suite as a regular user in a new offline container with a read-only checkout.
KWin runs with virtual outputs, its own home directory and a private D-Bus session.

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
desktop test. In particular, Fedora KDE and Kinoite need distinct coverage.

## Run one distribution locally

Use Linux x86-64 with Docker, Node 24, npm and zip. From the checkout root, run

```sh
npm ci
npm run build:kwin
docker build --pull --build-arg IMAGE=debian:13-slim -t ktiler-test ci
(
    set -e
    for suite in versions unit branding installer kwin terminal direct
    do
        ci/run.sh ktiler-test "$suite"
    done
)
```

Use `ubuntu:26.04` or `ubuntu:26.10` for Ubuntu. Run just one step with
`ci/run.sh ktiler-test terminal`. Rebuild the release after changing the installer
or script. Rebuild the image to pick up current packages.

## Release monitoring and promotion

[distributions.json](../ci/distributions.json) defines regular targets and
the latest reviewed versions of watch-only families. Pull requests run the
`pullRequest` subset. Pushes to `master` run all regular targets. Manual runs and
the daily 05:17 UTC schedule also check for releases. Preview discovery locally
with `GITHUB_EVENT_NAME=workflow_dispatch node ci/matrix.mjs`.

- The [Kubuntu image index](https://cdimage.ubuntu.com/kubuntu/releases/) must
  list an amd64 desktop beta or final ISO. Snapshot folders alone are ignored.
  New releases get an experimental Ubuntu package job. A missing Docker tag
  or broken package set can fail this job without blocking the regular matrix.
- [endoflife.date](https://endoflife.date/docs/api/v1/) supplies Debian releases,
  Fedora and openSUSE Leap notices, and end-of-life reminders for regular
  targets. New Debian releases get experimental jobs. Fedora and openSUSE are
  watch-only. Check vendor dates before retiring a target, especially for
  Kubuntu, whose support period may differ from Ubuntu's. A failed feed
  produces a warning while regular tests continue.
- Only a scheduled run in `jars/ktiler` can open an issue. Enable Issues and
  subscribe to issue notifications in the repository's **Watch** menu.
  The notification job alone requests write access to issues. It checks both
  open and closed bot issues by title so a beta and final release each get a
  single notice. Experimental jobs are retried on the next discovery run.
  GitHub can [pause scheduled workflows](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
  after 60 days without activity in a public repository.

After checking the job logs, add the family and version to `targets` and choose
whether to run it on pull requests. Add its badge to the README using the exact
URL-encoded job name for both `nameFilter` and `label`. Run `npm test` to verify
the names and localized Help pages. Review the release guidance in each website
catalog separately. For a watch-only release, advance the reviewed version in
`watchOnly` after triage. Adding a new package manager also requires a matching
image recipe, version probes and a target mapping.

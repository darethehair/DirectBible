# Unified private releases (candidate)

DirectBible publishes only fully verified assembled application and editorial corpus to its private deployment branch. Neither original repository needs to be deleted or available. This branch is not a public website.

A release manifest binds the source commit to the complete assembled file inventory and SHA-256 values. The installer resolves the private branch once and downloads the immutable deployment commit using authenticated GitHub CLI. Optional --revision selects an expected **source** revision and rejects a mismatch; historical releases may be installed using a previously downloaded archive and --archive. It does not silently fetch an unverified source commit.

Linux: Python 3.12+ and authenticated gh. Stop the local HTTP server first. For a fresh install, download release.py from a trusted verified source revision, then run:

    python3 release.py install /path/to/DirectBible

For existing installations, use the trusted new release.py outside the installation to bootstrap the first full update with the same command. Thereafter run ./update.sh from the installed release. Restart the server with the same localhost address and port so browser storage, settings and locally cloned voices remain accessible. Browser/PWA cache behavior still needs device testing.

The installer checks every file, rejects unexpected paths and archive symlinks, and stages beside the destination. It retains the entire former directory as DirectBible.previous, including any local files. It will refuse a second replacement until that backup has been moved aside. Roll back with ./update.sh --rollback (or external release.py rollback). The displaced release is retained. Directory switching uses two renames with exception recovery, not an atomic exchange; keep the server stopped and recover from .previous if interrupted between renames. Custom files within the installation are retained in the backup, not automatically copied into the release. Browser storage is not modified. No public publishing.

Release packaging must occur after full verification. Runtime legacy-blocked testing, real deployment authentication and browser cache migration remain acceptance gates; do not claim complete independence yet.

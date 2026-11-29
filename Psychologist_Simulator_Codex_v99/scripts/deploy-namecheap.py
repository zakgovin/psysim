"""Deploy a built revision to the dedicated cPanel application directory over explicit FTPS."""
import io
import json
import os
import re
import ssl
from ftplib import FTP, FTP_TLS, error_perm
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]


class DeploymentFTP(FTP_TLS):
    # Shared FTP hosts can require the TLS session from the authenticated
    # control connection to be reused on each separate upload connection.
    def ntransfercmd(self, cmd, rest=None):
        connection, size = FTP.ntransfercmd(self, cmd, rest)
        try:
            secure = self.context.wrap_socket(
                connection, server_hostname=self.host, session=self.sock.session
            )
        except BaseException:
            connection.close()
            raise
        return secure, size


def ensure_directory(ftp, path, known):
    if path in known:
        return
    ensure_directory(ftp, path.parent, known)
    try:
        ftp.mkd(str(path))
    except error_perm:
        # cPanel also returns 550 for directories that already exist.
        ftp.cwd(str(path))
        ftp.cwd("/")
    known.add(path)


def deploy():
    missing = [key for key in ("PSYSIM_FTP_HOST", "PSYSIM_FTP_USER", "PSYSIM_FTP_PASSWORD")
               if not os.environ.get(key)]
    if missing:
        raise SystemExit("Set these GitHub Actions repository secrets first: " + ", ".join(missing))
    revision = os.environ["GITHUB_SHA"]
    run_id = os.environ["GITHUB_RUN_ID"]
    attempt = os.environ["GITHUB_RUN_ATTEMPT"]
    if not re.fullmatch(r"[0-9a-f]{40}", revision) or not all(
        re.fullmatch(r"[0-9]+", value) for value in (run_id, attempt)
    ):
        raise ValueError("Invalid release identifier")
    release = PurePosixPath("/releases", f"{revision}-{run_id}-{attempt}")
    files = {ROOT / "playtest" / name: name for name in ("serve.mjs", "package.json")}
    for folder in ("client", "server"):
        base = ROOT / "dist" / folder
        for path in sorted(base.rglob("*")):
            if path.is_file():
                files[path] = folder + "/" + path.relative_to(base).as_posix()
    for path in sorted((ROOT / "drizzle").glob("*.sql")):
        files[path] = "database/" + path.name
    required = {"client/index.html", "client/app.js", "server/index.js", "database/0002_story_decisions.sql"}
    if not required.issubset(files.values()):
        raise ValueError("Incomplete build")
    # The cPanel startup file is CommonJS. Load the ES module inside its own package.
    startup = (
        "const path = require('node:path');\n"
        "process.env.PSYSIM_PUBLIC_URL = 'https://gamegestalt.net/psysim/';\n"
        "process.env.PSYSIM_DATA_DIR = path.resolve(__dirname, '../psysim-data');\n"
        f"process.env.PSYSIM_RELEASE = {json.dumps(revision)};\n"
        f"import('./{release.relative_to('/')}/serve.mjs').catch(error => {{\n"
        "  console.error(error); process.exit(1);\n"
        "});\n"
    )
    with DeploymentFTP(context=ssl.create_default_context(), timeout=60) as ftp:
        ftp.connect(os.environ["PSYSIM_FTP_HOST"], 21)
        ftp.login(os.environ["PSYSIM_FTP_USER"], os.environ["PSYSIM_FTP_PASSWORD"])
        ftp.prot_p()
        known = {PurePosixPath("/")}
        for path, relative in files.items():
            target = release / relative
            ensure_directory(ftp, target.parent, known)
            with path.open("rb") as source:
                ftp.storbinary("STOR " + str(target), source, blocksize=65536)
        ensure_directory(ftp, PurePosixPath("/tmp"), known)
        # Only switch the startup file after every file of this release is present.
        temporary = f"/app-{run_id}-{attempt}.new"
        ftp.storbinary("STOR " + temporary, io.BytesIO(startup.encode()))
        ftp.rename(temporary, "/app.js")
        ftp.storbinary("STOR /tmp/restart.txt", io.BytesIO(release.name.encode()))
    print(f"Uploaded revision {revision}")


if __name__ == "__main__":
    deploy()

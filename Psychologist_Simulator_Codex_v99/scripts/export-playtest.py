"""Package the built game and the offline playtest tools in one zip."""
from argparse import ArgumentParser
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

root = Path(__file__).resolve().parents[1]
parser = ArgumentParser(description=__doc__)
parser.add_argument("output", type=Path)
args = parser.parse_args()
if not (root / "dist/server/index.js").is_file():
    parser.error("Run node scripts/build.mjs before packaging")
args.output.parent.mkdir(parents=True, exist_ok=True)
with ZipFile(args.output, "w", ZIP_DEFLATED) as archive:
    def include(source, name):
        archive.write(source, "Psychologist_Simulator/" + name)

    for name in ["play.mjs", "serve.mjs", "START_HERE.md", "PLAYTEST_PROMPT.md", "package.json"]:
        include(root / "playtest" / name, name)
    for folder in ["client", "server"]:
        base = root / "dist" / folder
        for source in sorted(base.rglob("*")):
            if source.is_file():
                include(source, folder + "/" + source.relative_to(base).as_posix())
    for migration in sorted((root / "drizzle").glob("*.sql")):
        include(migration, "database/" + migration.name)

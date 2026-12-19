"""One team branch owns one area. Input: git diff --name-only --no-renames -z."""
import sys
from pathlib import PurePosixPath

AREAS = ("laden", "stadt", "interface", "produkte", "ausbau", "npc", "spielsystem", "kern")


def area_for(path):
    parts = PurePosixPath(path).parts
    if parts[:2] in (("kiez-cafe", "projekt"), ("kiez-cafe", "tests")):
        if len(parts) >= 4 and parts[2] in AREAS:
            return parts[2]
        return "kern"
    if parts[:1] == ("kiez-cafe",) or path in ("AGENTS.md", ".github/workflows/kiezkaffee.yml"):
        return "kern"
    return None


def main():
    branch = sys.argv[1]
    if branch not in {"team/" + a for a in AREAS}:
        sys.exit("Kein Bereichsbranch. Bitte team/<Kategorie> verwenden.")
    area = branch.split("/")[1]
    conflicts = []
    for value in sys.stdin.buffer.read().split(b"\0"):
        if not value:
            continue
        path = value.decode("utf-8", "surrogateescape")
        owner = area_for(path)
        if owner != area:
            conflicts.append(f"{path!r} gehört zu {owner or 'einem anderen Projekt'}")
    if conflicts:
        sys.exit("Nur Änderungen in " + area + " erlaubt.\n" + "\n".join(conflicts))
    print("Bereich OK:", area)


if __name__ == "__main__":
    main()

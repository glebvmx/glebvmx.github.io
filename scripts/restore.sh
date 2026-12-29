#!/usr/bin/env bash
set -euo pipefail
[[ $# == 0 || ( $# == 1 && $1 == --verify-only ) ]] || exit 2
[[ ! -e public && ! -L public ]] || { echo 'Use a clean checkout without public/' >&2; exit 1; }
[[ $(wc -l < delivery/archive.sha256) == 1 ]]
read -r digest archive < delivery/archive.sha256
[[ "$digest" =~ ^[0-9a-f]{64}$ && "$archive" =~ ^delivery/site-[0-9a-f]{40}\.zip$ ]]
sha256sum --check --strict delivery/archive.sha256
python3 - "$archive" "$@" <<'PY'
import hashlib
from pathlib import Path
import re
import stat
import sys
from zipfile import ZipFile

files = {}
for line in Path('delivery/files.sha256').read_text().splitlines():
    checksum, path = line.split('  ', 1)
    key = Path(path).relative_to('public')
    if (not re.fullmatch('[a-f0-9]{64}', checksum) or '..' in key.parts or
            not key.parts or path != 'public/' + str(key) or '\\' in path or str(key) in files):
        sys.exit('Invalid manifest')
    files[str(key)] = checksum
with ZipFile(sys.argv[1]) as archive:
    if sorted(archive.namelist()) != sorted(files) or 'index.html' not in files:
        sys.exit('Unexpected site contents')
    for name, checksum in files.items():
        if any(str(parent) in files for parent in Path(name).parents):
            sys.exit('File and directory names overlap in the site archive')
        entry = archive.getinfo(name)
        if entry.is_dir() or stat.S_ISLNK(entry.external_attr >> 16):
            sys.exit('Expected a regular file in the site archive')
        if hashlib.sha256(archive.read(name)).hexdigest() != checksum:
            sys.exit('Checksum mismatch in ' + name)
    if '--verify-only' not in sys.argv:
        archive.extractall('public')
PY
if [[ $# == 1 ]]; then exit 0; fi
sha256sum --quiet --check --strict delivery/files.sha256

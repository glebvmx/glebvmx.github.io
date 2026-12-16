#!/usr/bin/env bash
set -euo pipefail
[[ ! -e public ]] || { echo 'Use a clean checkout without public/' >&2; exit 1; }
[[ $(wc -l < delivery/archive.sha256) == 1 ]]
read -r digest archive < delivery/archive.sha256
[[ "$archive" =~ ^delivery/site-[0-9a-f]{40}\.zip$ ]]
sha256sum --check --strict delivery/archive.sha256
python3 - "$archive" <<'PY'
import hashlib
from pathlib import Path
import sys
from zipfile import ZipFile

files = {}
for line in Path('delivery/files.sha256').read_text().splitlines():
    checksum, path = line.split('  ', 1)
    key = Path(path).relative_to('public')
    if '..' in key.parts or str(key) in files:
        sys.exit('Invalid manifest')
    files[str(key)] = checksum
with ZipFile(sys.argv[1]) as archive:
    if sorted(archive.namelist()) != sorted(files) or 'index.html' not in files:
        sys.exit('Unexpected site contents')
    for name, checksum in files.items():
        if hashlib.sha256(archive.read(name)).hexdigest() != checksum:
            sys.exit('Checksum mismatch in ' + name)
    archive.extractall('public')
PY
sha256sum --quiet --check --strict delivery/files.sha256

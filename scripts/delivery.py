"""Transfer the original Pages bundle through the managed GitHub client."""
import argparse
import fcntl
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile
from zipfile import BadZipFile, ZipFile

REPO = 'glebvmx/glebvmx.github.io'
REPO_ID = 1499425055
OWNER = 'glebvmx'
CLIENT = '/usr/local/libexec/ctx-agent-secrets'
WORKFLOW = '.github/workflows/pages.yml'
RESTORE = Path(__file__).resolve().with_name('restore.sh')
DELIVERY = Path('delivery')
PIN = DELIVERY / 'archive.sha256'
FILES = DELIVERY / 'files.sha256'


def require(condition, message):
    if not condition:
        raise ValueError(message)


def git(*args):
    return subprocess.check_output(['git', *args], text=True).strip()


def api(path, payload=None):
    method = 'GET' if payload is None else 'POST'
    body = None if payload is None else json.dumps(payload).encode()
    output = subprocess.check_output(
        [CLIENT, 'github-api', '--direct-user', OWNER, method, '/repos/' + REPO + path],
        input=body)
    return json.loads(output) if method == 'GET' else None


def check_run(run, branch):
    require(run['repository']['id'] == run['head_repository']['id'] == REPO_ID
            and run['actor']['login'] == OWNER and run['head_branch'] == branch
            and run['event'] == 'workflow_dispatch' and run['path'] == WORKFLOW
            and run['run_attempt'] == 1 and run['status'] == 'completed'
            and run['conclusion'] == 'success' and re.fullmatch('[0-9a-f]{40}', run['head_sha']),
            'Expected the successful first Pages dispatch on this branch')


def fetch(run, name, target, expected=None):
    path = f"/actions/runs/{run['id']}/artifacts"
    matches = [item for item in api(path)['artifacts'] if item['name'] == name]
    require(len(matches) == 1, 'Expected exactly one named artifact')
    artifact = matches[0]
    origin = artifact['workflow_run']
    require(not artifact['expired'] and origin['id'] == run['id']
            and origin['head_branch'] == run['head_branch']
            and origin['head_sha'] == run['head_sha']
            and origin['head_repository_id'] == origin['repository_id'] == REPO_ID,
            'Expired or unrelated artifact')
    digest = artifact['digest']
    require(re.fullmatch('sha256:[0-9a-f]{64}', digest), 'Missing artifact digest')
    pin = digest[7:]
    require(expected is None or expected == pin, 'Recorded artifact digest differs from GitHub')
    print(f"Run {run['id']} artifact {artifact['id']} SHA-256 {pin}", flush=True)
    subprocess.run([CLIENT, 'github-artifact-download', '--direct-user', OWNER,
                    '--repo', REPO, '--run-id', str(run['id']), '--artifact-id', str(artifact['id']),
                    '--sha256', pin, '--file', str(target)], check=True, stdout=subprocess.DEVNULL)
    require(not target.is_symlink() and target.is_file()
            and target.stat().st_size == artifact['size_in_bytes']
            and hashlib.sha256(target.read_bytes()).hexdigest() == pin,
            'Downloaded bytes differ from the artifact pin')


def install(bundle, source):
    # Coordinate imports even when the targets do not exist yet.
    directory = os.open(DELIVERY, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        fcntl.flock(directory, fcntl.LOCK_EX | fcntl.LOCK_NB)
        install_locked(bundle, source)
    finally:
        os.close(directory)


def install_locked(bundle, source):
    archive = DELIVERY / f'site-{source}.zip'
    paths = [archive, FILES, PIN]
    require(DELIVERY.is_dir() and not DELIVERY.is_symlink(), 'Invalid delivery directory')
    with tempfile.TemporaryDirectory(dir=git('rev-parse', '--absolute-git-dir')) as stage:
        root = Path(stage)
        (root / DELIVERY).mkdir()
        with ZipFile(bundle) as outer:
            names = [entry.filename for entry in outer.infolist() if not entry.is_dir()]
            require(sorted(names) == sorted(map(str, paths)), 'Unexpected delivery bundle contents')
            for path in paths:
                (root / path).write_bytes(outer.read(str(path)))
        digest = hashlib.sha256((root / archive).read_bytes()).hexdigest()
        require((root / PIN).read_bytes() == f'{digest}  {archive}\n'.encode(),
                'Archive pin does not match the source and bytes')
        subprocess.run(['bash', str(RESTORE), '--verify-only'], cwd=root, check=True)
        require(not any(p.is_symlink() for p in paths), 'Unexpected symlink in delivery')
        if all(p.is_file() and p.read_bytes() == (root / p).read_bytes() for p in paths):
            print('Already imported')
            return
        # After an interruption the only possible changed files are the new,
        # untracked ZIP and (optionally) its exact file manifest. The old
        # archive pin stays at HEAD until the last rename commits the import.
        resume = archive.exists()
        if resume:
            require(archive.is_file() and archive.read_bytes() == (root / archive).read_bytes()
                    and not git('ls-files', '--', str(archive)),
                    'This source already has a different or committed archive')
        require(not git('status', '--porcelain', '--', str(PIN))
                and (not git('status', '--porcelain', '--', str(FILES))
                     or (resume and FILES.read_bytes() == (root / FILES).read_bytes()
                         and not git('diff', '--cached', '--name-only', '--', str(FILES)))),
                'Commit or restore pending manifest changes first')
        if not resume:
            archive.hardlink_to(root / archive)
        try:
            (root / 'previous').hardlink_to(FILES)
            (root / FILES).replace(FILES)
            (root / PIN).replace(PIN)
        except OSError:
            if (root / 'previous').exists():
                (root / 'previous').replace(FILES)
            if not resume:
                archive.unlink()
            raise
        print(f'Imported {archive} SHA-256 {digest}')


def prepare(branch, run, version, probe):
    with ZipFile(probe) as bundle:
        require(bundle.namelist() == ['archive.sha256'], 'Invalid delivery check')
        manifest = bundle.read('archive.sha256')
    require(manifest == PIN.read_bytes(), 'Active delivery has changed')
    source = git('rev-parse', 'HEAD')
    require(api('/commits/' + branch)['sha'] == source, 'Push the reserved source first')
    require(git('rev-parse', 'HEAD^') == run['head_sha'], 'Probe the parent of the reserved commit')
    require(re.fullmatch('site-[a-z0-9-]+-r[0-9]+', version), 'Invalid version')
    latest = api('/actions/workflows/pages.yml/runs?per_page=1')['workflow_runs'][0]
    number = run['run_number'] + 1
    require(latest['id'] == run['id'] and
            f'Pages-Reservation: {version} run {number}' in git('log', '-1', '--format=%B').splitlines(),
            'Reconcile the reservation and intervening runs before dispatch')
    print(f'Dispatching run {number} once. Check its state before any retry.', flush=True)
    api('/actions/workflows/pages.yml/dispatches', {
        'ref': branch, 'inputs': {'source': source, 'prepare': version,
                                   'delivery_check': hashlib.sha256(manifest).hexdigest()}})


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    modes = parser.add_subparsers(dest='mode', required=True)
    check = modes.add_parser('prepare', help='Verify a delivery probe, then dispatch once')
    check.add_argument('run', type=int, help='Successful probe run ID')
    check.add_argument('version')
    release = modes.add_parser('import', help='Import a successful preparation without building')
    release.add_argument('run', type=int)
    release.add_argument('--sha256', help='Previously recorded outer artifact SHA-256')
    args = parser.parse_args()
    require(args.run > 0 and git('remote', 'get-url', 'origin') == f'https://github.com/{REPO}.git',
            'Expected the site HTTPS origin and a positive run ID')
    branch = git('branch', '--show-current')
    require(branch and branch != 'main' and not git('rev-parse', '--show-prefix'),
            'Run at the root of the release branch')
    access = json.loads(subprocess.check_output(['ctx', 'access', 'check', 'github']))
    require(access.get('ok') and access.get('consumer_check') == 'verified'
            and access.get('vault') == 'verified', 'GitHub access is not verified')
    project = api('')
    require(project['id'] == REPO_ID and project['full_name'] == REPO
            and project['permissions']['push'], 'Check the repository and owner access')
    run = api(f'/actions/runs/{args.run}')
    require(run['id'] == args.run, 'Wrong run ID')
    check_run(run, branch)
    source = run['head_sha']
    with tempfile.TemporaryDirectory() as stage:
        bundle = Path(stage) / 'original.zip'
        if args.mode == 'prepare':
            fetch(run, 'delivery-check-' + source, bundle)
            prepare(branch, run, args.version, bundle)
            return
        git('merge-base', '--is-ancestor', source, 'HEAD')
        git('diff', '--exit-code', '--quiet', source, 'HEAD', '--', '.', ':!README.md',
            ':!.github/workflows/pages.yml', ':!scripts/delivery.py', ':!scripts/test_delivery.py',
            ':!scripts/restore.sh')
        reservations = re.findall(r'^Pages-Reservation: (site-[a-z0-9-]+-r[0-9]+) run ([0-9]+)$',
                                  git('log', '-1', '--format=%B', source), re.M)
        require(len(reservations) == 1 and int(reservations[0][1]) == run['run_number'],
                'Source reservation does not match the run')
        fetch(run, reservations[0][0] + '-' + source, bundle, args.sha256)
        install(bundle, source)


if __name__ == '__main__':
    try:
        main()
    except (ValueError, OSError, KeyError, BadZipFile, subprocess.CalledProcessError) as error:
        sys.exit(f'Delivery stopped: {error}')

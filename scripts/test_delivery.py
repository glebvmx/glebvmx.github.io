"""Offline release checks for the Pages runner. No render or GitHub writes."""
import hashlib
from io import BytesIO
import os
from pathlib import Path
import subprocess
import tempfile
import unittest
from unittest.mock import patch
from zipfile import ZipFile

import delivery as client


SOURCE = 'a' * 40
ARCHIVE = f'delivery/site-{SOURCE}.zip'
PIN = 'delivery/archive.sha256'
FILES = 'delivery/files.sha256'
BRANCH = 'design/test'


def digest(data):
    return hashlib.sha256(data).hexdigest()


def packed(items):
    buf = BytesIO()
    with ZipFile(buf, 'w') as archive:
        for name, data in items.items():
            archive.writestr(name, data)
    return buf.getvalue()


def fixture(page=b'example', path='index.html'):
    archive = packed({path: page})
    return {ARCHIVE: archive,
            PIN: f'{digest(archive)}  {ARCHIVE}\n'.encode(),
            FILES: f'{digest(page)}  public/{path}\n'.encode()}


class Delivery(unittest.TestCase):
    def setUp(self):
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.addCleanup(os.chdir, Path.cwd())
        os.chdir(temp.name)
        Path('delivery').mkdir()
        Path(PIN).write_bytes(b'previous pin')
        Path(FILES).write_bytes(b'previous manifest')
        self.original = self.snapshot()
        self.git = patch.object(client, 'git', return_value='').start()
        self.addCleanup(patch.stopall)
        self.run_info = dict(id=111, head_sha=SOURCE, head_branch=BRANCH,
                             repository={'id': client.REPO_ID}, head_repository={'id': client.REPO_ID},
                             actor={'login': client.OWNER}, run_attempt=1, event='workflow_dispatch',
                             path=client.WORKFLOW, status='completed', conclusion='success')

    def snapshot(self):
        return {str(f): f.read_bytes() for f in Path('delivery').iterdir()}

    def install(self, items):
        client.install(BytesIO(packed(items)), SOURCE)

    def test_original_bytes_and_replay(self):
        data = fixture()
        self.install(data)
        self.install(data)
        self.assertEqual(self.snapshot(), data)
        self.assertFalse(Path('public').exists())
        subprocess.run(['bash', str(client.RESTORE)], check=True)
        self.assertEqual(Path('public/index.html').read_bytes(), b'example')
        with self.assertRaises(ValueError):
            self.install(fixture(b'changed'))
        self.assertEqual(self.snapshot(), data)

    def test_reject_incomplete_modified_or_unsafe_bundle(self):
        overlap = fixture()
        overlap[ARCHIVE] = packed({'index.html': b'example', 'index.html/child': b'example'})
        overlap[PIN] = f'{digest(overlap[ARCHIVE])}  {ARCHIVE}\n'.encode()
        overlap[FILES] += overlap[FILES].replace(b'index.html', b'index.html/child')
        cases = [fixture() | {PIN: b'invalid'}, fixture() | {FILES: b''},
                 fixture() | {FILES: fixture(b'other')[FILES]},
                 fixture() | {'../extra': b'bad'}, fixture(path='../index.html'),
                 fixture() | {ARCHIVE: b'changed'}, {PIN: b'partial'}, overlap]
        for items in cases:
            with self.subTest(names=list(items)):
                with self.assertRaises((ValueError, subprocess.CalledProcessError)):
                    self.install(items)
                self.assertEqual(self.snapshot(), self.original)
                self.assertFalse(Path('public').exists())

    def test_modified_checkout(self):
        self.git.side_effect = lambda *args: ' M delivery/archive.sha256' if args[0] == 'status' else ''
        with self.assertRaises(ValueError):
            self.install(fixture())
        self.assertEqual(self.snapshot(), self.original)

    def test_recover_interrupted_import(self):
        data = fixture()
        original = Path.replace

        def interrupt(path, target):
            if str(target) == PIN:
                raise KeyboardInterrupt()
            return original(path, target)

        with patch.object(Path, 'replace', interrupt), self.assertRaises(KeyboardInterrupt):
            self.install(data)
        self.assertEqual(Path(PIN).read_bytes(), self.original[PIN])
        self.assertEqual(Path(FILES).read_bytes(), data[FILES])
        self.git.side_effect = lambda *args: ' M ' + FILES if args[0] == 'status' and args[-1] == FILES else ''
        self.install(data)
        self.assertEqual(self.snapshot(), data)

    def test_restore_on_write_error(self):
        original = Path.replace

        def refuse(path, target):
            if str(target) == PIN:
                raise OSError('write failed')
            return original(path, target)

        with patch.object(Path, 'replace', refuse), self.assertRaises(OSError):
            self.install(fixture())
        self.assertEqual(self.snapshot(), self.original)

    def test_run_identity(self):
        client.check_run(self.run_info, BRANCH)
        for change in [dict(repository={'id': 9}), dict(head_branch='main'), dict(run_attempt=2),
                       dict(conclusion='failure'), dict(event='push'), dict(actor={'login': 'bot'})]:
            with self.assertRaises(ValueError):
                client.check_run(self.run_info | change, BRANCH)

    @patch.object(client, 'api')
    @patch.object(client.subprocess, 'run')
    def test_artifact_identity_and_bytes(self, download, api):
        origin = dict(id=111, head_sha=SOURCE, head_branch=BRANCH, repository_id=client.REPO_ID,
                      head_repository_id=client.REPO_ID)
        data = packed(fixture())
        record = dict(id=5, name='bundle', expired=False, digest='sha256:' + digest(data),
                      size_in_bytes=len(data), workflow_run=origin)
        target = Path('client.zip')
        for change in [dict(expired=True), dict(workflow_run=origin | {'id': 19}),
                       dict(workflow_run=origin | {'head_sha': 'b' * 40}), dict(digest='invalid')]:
            api.return_value = {'artifacts': [record | change]}
            with self.assertRaises(ValueError):
                client.fetch(self.run_info, 'bundle', target)
        api.return_value = {'artifacts': [record]}
        with self.assertRaises(ValueError):
            client.fetch(self.run_info, 'bundle', target, '0' * 64)
        download.assert_not_called()
        download.side_effect = lambda *a, **kw: target.write_bytes(b'X' * len(data))
        with self.assertRaises(ValueError):
            client.fetch(self.run_info, 'bundle', target)
        download.side_effect = lambda *a, **kw: target.write_bytes(data)
        client.fetch(self.run_info, 'bundle', target, digest(data))
        self.assertEqual(target.read_bytes(), data)

    @patch.object(client, 'api')
    def test_probe_before_dispatch(self, api):
        def probe(pin):
            return BytesIO(packed({'archive.sha256': pin}))
        run = self.run_info | {'run_number': 30}
        with self.assertRaises(ValueError):
            client.prepare(BRANCH, run, 'site-test-r1', probe(b'stale'))
        api.assert_not_called()
        head = 'b' * 40
        self.git.side_effect = [head, SOURCE, 'Pages-Reservation: site-test-r1 run 31']
        api.side_effect = [{'sha': head}, {'workflow_runs': [run]}, None]
        client.prepare(BRANCH, run, 'site-test-r1', probe(Path(PIN).read_bytes()))
        api.assert_called_with('/actions/workflows/pages.yml/dispatches',
                               {'ref': BRANCH, 'inputs': {'source': head, 'prepare': 'site-test-r1',
                                'delivery_check': digest(Path(PIN).read_bytes())}})

    @patch.object(client, 'api')
    def test_end_to_end_import(self, api):
        data = fixture()
        payload = packed(data)
        record = dict(id=5, name='site-test-r1-' + SOURCE, expired=False,
                      digest='sha256:' + digest(payload), size_in_bytes=len(payload),
                      workflow_run=dict(id=111, head_sha=SOURCE, head_branch=BRANCH,
                                        repository_id=client.REPO_ID, head_repository_id=client.REPO_ID))
        api.side_effect = [dict(id=client.REPO_ID, full_name=client.REPO, permissions={'push': True}),
                           self.run_info | {'run_number': 31}, {'artifacts': [record]}]
        self.git.side_effect = lambda *args: {
            'remote': f'https://github.com/{client.REPO}.git',
            'branch': BRANCH, 'log': 'Pages-Reservation: site-test-r1 run 31'
        }.get(args[0], '')
        access = b'{"ok":true,"consumer_check":"verified","vault":"verified"}'
        real_run = subprocess.run

        def transfer(command, **options):
            if command[0] != client.CLIENT:
                return real_run(command, **options)
            self.assertEqual(command[1:-1], [
                'github-artifact-download', '--direct-user', 'glebvmx', '--repo', client.REPO,
                '--run-id', '111', '--artifact-id', '5', '--sha256', digest(payload), '--file'])
            Path(command[-1]).write_bytes(payload)

        with patch.object(client.sys, 'argv', ['delivery.py', 'import', '111', '--sha256', digest(payload)]), \
                patch.object(subprocess, 'check_output', return_value=access), \
                patch.object(subprocess, 'run', side_effect=transfer):
            client.main()
        self.assertEqual(self.snapshot(), data)


if __name__ == '__main__':
    unittest.main()

"""Run the pinned uploader's Python against synthetic OIDC and Worker endpoints."""
import contextlib
import io
import json
import os
from pathlib import Path
import secrets
import tempfile
import textwrap
import unittest
from unittest.mock import patch
from urllib.parse import parse_qs, urlsplit

source = (Path(__file__).resolve().parents[1] / '.github/workflows/arena-upload.yml').read_text()
program = compile(textwrap.dedent(source.rsplit('        run: |', 1)[1]), 'arena-upload.yml', 'exec')
room = dict(name='ROOM', type='durable_object_namespace', class_name='Crucible')
key = 'RIFTBURN_STATS_PIN'
protected = dict(name=key, type='secret_text')
reader = '672c01c3-c025-40f9-b89b-5abcc03e8261'


class Upload(unittest.TestCase):
    def setUp(self):
        self.pin = ''.join(secrets.choice('0123456789') for _ in range(16))
        self.credential = secrets.token_hex(18)
        self.bindings = [room]
        self.folder = "/"
        self.reads = []
        self.logins = []
        self.uploads = []

    def respond(self, request, timeout):
        target = urlsplit(request.full_url)
        if target.hostname == 'test.actions.githubusercontent.com':
            self.assertEqual(parse_qs(target.query)['audience'], ['https://app.infisical.com'])
            result = dict(value='fixture')
        elif target.hostname == 'app.infisical.com':
            if target.path == '/api/v1/auth/oidc-auth/login':
                self.assertEqual(json.loads(request.data)['identityId'], reader)
                self.logins.append(secrets.token_hex(10))
                result = dict(accessToken=self.logins[-1])
            else:
                self.assertEqual(request.headers['Authorization'], 'Bearer ' + self.logins[len(self.reads)])
                query = parse_qs(target.query)
                for field, value in dict(projectId='b5012b75-518f-48a1-a517-c71d2f005294', environment='prod', secretPath='/', includeImports='false',
                                         expandSecretReferences='false', type='shared').items():
                    self.assertEqual(query[field], [value])
                name = target.path.split('/')[-1]
                self.reads.append(name)
                value = {key: self.pin, 'RIFTBURN_WORKER_TOKEN': self.credential}[name]
                result = dict(secret=dict(workspace=query['projectId'][0], environment='prod',
                                          type='shared', secretPath=self.folder, secretKey=name, secretValue=value))
        else:
            self.assertEqual(target.hostname, 'api.cloudflare.com')
            self.assertEqual(request.headers['Authorization'], 'Bearer ' + self.credential)
            if request.get_method() == 'PUT':
                self.assertTrue(target.path.endswith('/workers/scripts/riftburn-arena'))
                self.assertNotIn(self.credential.encode(), request.data)
                self.uploads.append(json.loads(request.data.split(b'\r\n\r\n', 1)[1].split(b'\r\n')[0]))
                result = dict(success=True)
            else:
                self.assertTrue(target.path.endswith('/riftburn-arena/settings'))
                result = dict(result=dict(bindings=self.bindings))
        return io.BytesIO(json.dumps(result).encode())

    def publish(self):
        env = dict(READER="untrusted", ACTIONS_ID_TOKEN_REQUEST_URL='https://test.actions.githubusercontent.com/',
                   ACTIONS_ID_TOKEN_REQUEST_TOKEN='fixture')
        output = io.StringIO()
        with tempfile.TemporaryDirectory() as root, contextlib.chdir(root), patch.dict(os.environ, env, clear=True), \
                patch('urllib.request.OpenerDirector.open', side_effect=self.respond), contextlib.redirect_stdout(output):
            Path('artifact').mkdir()
            Path('artifact/arena.mjs').write_text('export default {}')
            try:
                exec(program, {})
            finally:
                self.assertNotIn(self.credential, output.getvalue())
                self.assertNotIn(self.pin, output.getvalue())

    def test_other_folder_cannot_supply_a_credential(self):
        self.folder = "/other"
        with self.assertRaises(SystemExit):
            self.publish()
        self.assertEqual(self.uploads, [])

    def test_existing_room(self):
        self.publish()
        self.assertEqual(len(self.logins), 2)
        self.assertEqual(self.reads, ['RIFTBURN_WORKER_TOKEN', key])
        self.assertEqual(self.uploads[0]['bindings'], [room, dict(protected, text=self.pin)])
        self.assertNotIn('migrations', self.uploads[0])

    def test_rotate(self):
        self.bindings = [protected, room]
        self.publish()
        self.assertEqual(len(self.uploads), 1)

    def test_reject_drift(self):
        for bindings in ([protected], [room, room], [room, dict(protected, type='plain_text')],
                         [room, dict(name='OTHER')], [dict(room, class_name='Other')]):
            self.setUp()
            self.bindings = bindings
            with self.assertRaisesRegex(SystemExit, 'binding check'):
                self.publish()
            self.assertFalse(self.uploads)

    def test_reject_short_pin(self):
        self.pin = 'short-pin'
        with self.assertRaisesRegex(SystemExit, 'Read RIFTBURN_STATS_PIN'):
            self.publish()
        self.assertFalse(self.uploads)


if __name__ == '__main__':
    unittest.main()

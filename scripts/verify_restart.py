"""Verify MySQL persistence across real application restarts on an isolated HTTP port.
First build the jar with ./mvnw package and export DB_PASSWORD.
"""
import json
import os
from pathlib import Path
import subprocess
import tempfile
import time
from urllib.request import Request, urlopen
from urllib.error import HTTPError, URLError

PORT = os.getenv('VERIFY_PORT', '8081')
BASE = 'http://127.0.0.1:' + PORT
JAR = Path('target/cs348-project-0.0.1-SNAPSHOT.jar')
assert JAR.exists(), 'Build the application jar first with ./mvnw package'
assert 'DB_PASSWORD' in os.environ, 'Export DB_PASSWORD first'
try:
    urlopen(BASE + '/api/hello', timeout=1)
except URLError:
    pass
else:
    raise RuntimeError('Verification port is already occupied; choose VERIFY_PORT')

process = None
log = tempfile.TemporaryFile(mode='w+')

def call(method, path, body=None):
    req = Request(BASE + path, method=method, headers={'Content-Type': 'application/json'},
                  data=None if body is None else json.dumps(body).encode())
    with urlopen(req, timeout=10) as response:
        raw = response.read()
        return json.loads(raw) if raw else None

def stop():
    global process
    if process:
        process.terminate()
        try:
            process.wait(timeout=15)
        except subprocess.TimeoutExpired:
            process.kill()
            process.wait()
        process = None

def start():
    global process
    env = os.environ.copy()
    env['SERVER_PORT'] = PORT
    process = subprocess.Popen(['java', '-jar', str(JAR)], env=env, stdout=log, stderr=log)
    for _ in range(60):
        if process.poll() is not None:
            raise RuntimeError('Backend exited during startup. Check MySQL and DB_* configuration.')
        try:
            return call('GET', '/api/platforms')
        except (URLError, ConnectionError):
            time.sleep(.5)
    raise RuntimeError('Backend did not become ready')

gid = None
try:
    platforms = start()
    verify_env = os.environ.copy()
    verify_env['API_BASE'] = BASE
    subprocess.run(['python3', 'scripts/verify_api.py'], env=verify_env, check=True)
    initial = call('GET', '/api/games/report')
    body = {'title': 'Restart verification', 'genre': 'Puzzle', 'platformId': platforms[0]['id'],
            'status': 'Backlog', 'rating': None}
    game = call('POST', '/api/games', body)
    gid = game['id']
    body.update(status='Completed', rating=7)
    call('PUT', f'/api/games/{gid}', body)
    stop()
    assert start() == platforms
    saved = call('GET', f'/api/games/{gid}')
    assert saved['rating'] == 7 and saved['status'] == 'Completed'
    assert call('GET', '/api/games/report')['totalGames'] == initial['totalGames'] + 1
    print('PASS: inserted/updated game survives application restart; seed data not duplicated')
    call('DELETE', f'/api/games/{gid}')
    stop()
    assert start() == platforms
    try:
        call('GET', f'/api/games/{gid}')
    except HTTPError as error:
        assert error.code == 404
    else:
        raise AssertionError('Deleted game returned after restart')
    assert call('GET', '/api/games/report')['totalGames'] == initial['totalGames']
    gid = None
    print('PASS: deletion survives application restart; platforms and original record counts unchanged')
finally:
    if gid and process and process.poll() is None:
        try:
            call('DELETE', f'/api/games/{gid}')
        except HTTPError:
            pass
    stop()
    log.close()

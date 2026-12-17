"""Exercise the running API and optionally verify rows/constraints directly in MySQL.
Uses temporary test records only; requires Python 3 standard library.
"""
import json
import math
import os
import shutil
import subprocess
import uuid
from urllib.request import Request, urlopen
from urllib.error import HTTPError
from urllib.parse import urlencode

BASE = os.getenv('API_BASE', 'http://127.0.0.1:8080')

def api(method, path, body=None, expected=200):
    request = Request(BASE + path, method=method,
                      data=None if body is None else json.dumps(body).encode(),
                      headers={'Content-Type': 'application/json'})
    try:
        response = urlopen(request, timeout=10)
    except HTTPError as error:
        response = error
    raw = response.read().decode()
    assert response.code == expected, (method, path, response.code, raw)
    return json.loads(raw) if raw else None

def report(**filters):
    result = api('GET', '/api/games/report?' + urlencode(filters))
    rows = result['games']
    rated = [g['rating'] for g in rows if g['rating'] is not None]
    assert result['totalGames'] == len(rows)
    assert (result['averageRating'] is None if not rated else
            math.isclose(result['averageRating'], sum(rated) / len(rated), abs_tol=0.0001))
    return result

def sql(query, fails=False):
    executable = shutil.which('mysql') or '/usr/local/mysql/bin/mysql'
    env = os.environ.copy()
    env['MYSQL_PWD'] = os.environ['DB_PASSWORD']
    command = [executable, '-h', os.getenv('DB_HOST', '127.0.0.1'), '-P',
               os.getenv('DB_PORT', '3306'), '-u', os.getenv('DB_USER', 'root'),
               '-N', os.getenv('DB_NAME', 'cs348_game_tracker'), '-e', query]
    result = subprocess.run(command, env=env, capture_output=True, text=True)
    assert (result.returncode != 0) if fails else (result.returncode == 0), result.stderr
    return result.stdout.strip()

created = []
try:
    platforms = api('GET', '/api/platforms')
    assert platforms
    platform_id = platforms[0]['id']
    initial = api('GET', '/api/games')
    baseline = report()
    print('PASS: list games/platforms and baseline report statistics')
    body = {'title': 'API verification ' + uuid.uuid4().hex[:8], 'genre': 'Puzzle',
            'platformId': platform_id, 'status': 'Backlog', 'rating': None}
    game = api('POST', '/api/games', body, 201)
    created.append(game['id'])
    gid = game['id']
    assert api('GET', f'/api/games/{gid}')['rating'] is None
    assert report()['totalGames'] == baseline['totalGames'] + 1
    if 'DB_PASSWORD' in os.environ:
        assert sql(f'SELECT COUNT(*) FROM games WHERE id={gid} AND rating IS NULL') == '1'
    print('PASS: create, retrieve, unrated record, MySQL insert, report after insert')
    # Exercise a NULL-only aggregate without relying on the initial sample data.
    if 'DB_PASSWORD' in os.environ:
        unique_platform = 'Verification ' + uuid.uuid4().hex
        isolated_id = int(sql(f"INSERT INTO platforms(name) VALUES ('{unique_platform}'); SELECT LAST_INSERT_ID();"))
        try:
            api('PUT', f'/api/games/{gid}', body | {'platformId': isolated_id})
            isolated = report(platformId=isolated_id)
            assert isolated['totalGames'] == 1 and isolated['averageRating'] is None
            empty = report(platformId=isolated_id, minRating=1)
            assert empty['totalGames'] == 0 and empty['averageRating'] is None
        finally:
            api('PUT', f'/api/games/{gid}', body)
            sql(f'DELETE FROM platforms WHERE id={isolated_id}')
        print('PASS: unrated-only and empty report aggregates')
    body.update(status='Completed', rating=8)
    api('PUT', f'/api/games/{gid}', body)
    assert api('GET', f'/api/games/{gid}')['rating'] == 8
    if 'DB_PASSWORD' in os.environ:
        assert sql(f"SELECT COUNT(*) FROM games WHERE id={gid} AND rating=8 AND status='Completed'") == '1'
    for filters in ({'platformId': platform_id}, {'status': 'Completed'}, {'minRating': 8},
                    {'platformId': platform_id, 'status': 'Completed', 'minRating': 8}):
        result = report(**filters)
        assert any(g['id'] == gid for g in result['games'])
        for g in result['games']:
            assert 'platformId' not in filters or g['platform']['id'] == filters['platformId']
            assert 'status' not in filters or g['status'] == filters['status']
            assert 'minRating' not in filters or (g['rating'] is not None and g['rating'] >= filters['minRating'])
    assert not any(g['id'] == gid for g in report(minRating=9)['games'])
    print('PASS: update persists, individual/combined filters, counts and averages')
    # Empty reports, null-only averages, and literal SQL-like titles.
    body.update(title="Test ' OR 1=1 --", rating=None)
    api('PUT', f'/api/games/{gid}', body)
    assert api('GET', f'/api/games/{gid}')['title'] == body['title']
    report(status='Backlog', minRating=10)
    for changes in ({'title': ' '}, {'title': 'x'*151}, {'genre': ''}, {'genre': 'x'*51},
                    {'platformId': 2147483647}, {'platformId': None}, {'status': 'playing'},
                    {'status': None}, {'rating': 0}, {'rating': 11}, {'rating': 1.5}, {'platformId': 1.5}):
        api('POST', '/api/games', body | changes, 400)
    api('GET', '/api/games/2147483647', expected=404)
    api('PUT', '/api/games/2147483647', body, 404)
    api('DELETE', '/api/games/2147483647', expected=404)
    for query in ('minRating=0', 'minRating=11', 'minRating=abc', 'status=INVALID',
                  'platformId=2147483647', 'platformId=abc'):
        api('GET', '/api/games/report?' + query, expected=400)
    if 'DB_PASSWORD' in os.environ:
        sql(f"UPDATE games SET rating=11 WHERE id={gid}", fails=True)
        sql(f"UPDATE games SET status='playing' WHERE id={gid}", fails=True)
        sql(f"UPDATE games SET platform_id=2147483647 WHERE id={gid}", fails=True)
        sql(f'DELETE FROM platforms WHERE id={platform_id}', fails=True)
    print('PASS: input errors, missing records, bound input, MySQL CHECK and FK restrictions')
    api('DELETE', f'/api/games/{gid}', expected=204)
    created.remove(gid)
    api('GET', f'/api/games/{gid}', expected=404)
    assert report()['totalGames'] == baseline['totalGames']
    assert api('GET', '/api/platforms') == platforms
    if 'DB_PASSWORD' in os.environ:
        assert sql(f'SELECT COUNT(*) FROM games WHERE id={gid}') == '0'
    print('PASS: deletion persists, platforms survive, report reflects deletion')
    # HelloController returns text, not JSON.
    with urlopen(BASE + '/api/hello') as response:
        assert 'Hello World!' in response.read().decode()
    print('PASS: preserved HelloController')
finally:
    for gid in created:
        api('DELETE', f'/api/games/{gid}', expected=204)

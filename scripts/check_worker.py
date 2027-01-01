#!/usr/bin/env python3
"""Read-only smoke check against your actual deployed Worker. No writes or credentials."""
import datetime as dt
import json
import re
import sys
import time
import urllib.error
import urllib.request

if len(sys.argv) != 2 or not re.fullmatch(r'https://trenes-tiempo-real-api\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.workers\.dev/?', sys.argv[1]):
    sys.exit('Uso: python3 scripts/check_worker.py https://trenes-tiempo-real-api.TU-SUBDOMINIO.workers.dev')
origin = 'https://w2xkqy9yrz-maker.github.io'
req = urllib.request.Request(sys.argv[1].rstrip('/') + '/api/state', headers={'Origin': origin, 'User-Agent': 'TrenesTiempoReal-HealthCheck/1.0 (+https://github.com/w2xkqy9yrz-maker/trenes-tiempo-real)'})
try:
    with urllib.request.urlopen(req, timeout=30) as resp:
        if resp.headers.get('Access-Control-Allow-Origin') != origin:
            sys.exit('ERROR: CORS no permite la web de GitHub Pages.')
        state = json.load(resp)
except urllib.error.HTTPError as e:
    print(f'HTTP {e.code} | server={e.headers.get("Server", "?")} | content-type={e.headers.get("Content-Type", "?")}')
    print('Respuesta:', e.read(250).decode('utf-8', 'replace').replace('\n', ' '))
    sys.exit('NO ACTIVAR hasta revisar la respuesta HTTP del Worker.')
except (OSError, ValueError) as e:
    sys.exit(f'ERROR: {e}')
keys = ('cer_positions','ld_positions','cer_updates','ld_updates','alerts')
errors = []
for key in keys:
    feed = state.get('feeds', {}).get(key, {})
    data = feed.get('data') or {}
    try:
        ts = float(data['header']['timestamp'])
        elapsed = time.time() - ts
        stamp = dt.datetime.fromtimestamp(ts, dt.timezone.utc).isoformat()
        entities = data.get('entity', [])
        good = feed.get('ok') is True and isinstance(entities, list) and -60 <= elapsed <= (1200 if key == 'ld_positions' else 180)
        print(f'{key}: {"OK" if good else "REVISAR"} | entidades={len(entities)} | origen={stamp} | antigüedad={elapsed:.0f} s')
    except (TypeError, KeyError, ValueError, OverflowError, OSError):
        good = False
        print(f'{key}: REVISAR | sin hora de origen válida')
    if not good:
        errors.append(key)
if errors:
    sys.exit('NO ACTIVAR hasta revisar: ' + ', '.join(errors))
print('OK: cinco fuentes accesibles y CORS correcto. Repite al cabo de un minuto para comprobar que las horas avanzan; no garantiza disponibilidad futura.')

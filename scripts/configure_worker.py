#!/usr/bin/env python3
"""Generate Pages' public config from RENFE_API_BASE (empty means snapshot mode)."""
import json
import os
import pathlib
import re
import sys

URL_RE = re.compile(r'https://trenes-tiempo-real-api\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.workers\.dev')
root = pathlib.Path(__file__).resolve().parents[1]
url = os.environ.get('RENFE_API_BASE', '').strip().rstrip('/')
if url.lower() == 'off':
    url = ''
if url and not URL_RE.fullmatch(url):
    sys.exit('RENFE_API_BASE debe ser la URL HTTPS workers.dev real de trenes-tiempo-real-api, sin ruta.')
path = root / 'web/config.js'
path.write_text(
    '// Generado por scripts/configure_worker.py durante el build.\n'
    '// RENFE_API_BASE=off desactiva la conexión directa en producción.\n'
    "window.TRAINS_CONFIG = { apiBase: ['localhost','127.0.0.1'].includes(location.hostname) ? location.origin : "
    + json.dumps(url) + ' };\n',
    encoding='utf-8',
)
print('Modo directo configurado.' if url else 'Modo instantánea (sin URL de Worker).')

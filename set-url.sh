#!/bin/bash
# Imposta il sito da aprire nel modulo, alza la versione e pubblica su GitHub.
# Uso: ./set-url.sh https://iltuosito/
set -euo pipefail
cd "$(dirname "$0")"

URL="${1:-}"
[ -z "$URL" ] && { echo "Uso: ./set-url.sh https://indirizzo/"; exit 1; }

python3 - "$URL" <<'PY'
import json, sys
url = sys.argv[1]
p = 'package.json'
d = json.load(open(p))
d['websiteURL'] = url
# bump patch: jsdelivr ha cache, una versione nuova la invalida subito
v = d.get('version', '1.0.0').split('.')
v[-1] = str(int(v[-1]) + 1)
d['version'] = '.'.join(v)
json.dump(d, open(p, 'w'), indent=2, ensure_ascii=False)
open(p, 'a').write('\n')
print('websiteURL:', d['websiteURL'])
print('version:', d['version'])
PY

git add -A
git commit -m "sito: $URL (v$(python3 -c "import json;print(json.load(open('package.json'))['version'])"))" >/dev/null
git push
echo "Pubblicato. Su TizenBrew: Module Manager -> rimuovi e riaggiungi il modulo (o riavvia) per rileggere package.json."

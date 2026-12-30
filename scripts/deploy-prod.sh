#!/bin/sh
# Pubblica il codice locale su moviq.it: build SEO, controlli, upload, backup e
# scambio della cartella live. Il server è quello indicato in pull-prod.sh.
#   sh scripts/deploy-prod.sh
set -eu

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
export PATH="/opt/homebrew/bin:$PATH"

HOST="$(sed -n 's/^HOST="\([^"]*\)".*/\1/p' scripts/pull-prod.sh)"
REMOTE_DIST="$(sed -n 's/^REMOTE_DIST="\([^"]*\)".*/\1/p' scripts/pull-prod.sh)"
if [ -z "$HOST" ] || [ -z "$REMOTE_DIST" ]; then
  echo "HOST o REMOTE_DIST non trovati in scripts/pull-prod.sh" >&2; exit 1
fi
STAMP="$(date +%Y%m%d-%H%M%S)"
SSH="ssh -i $HOME/.ssh/id_ed25519 -o BatchMode=yes"

# Prima di costruire: il server risponde e contiene davvero il sito.
$SSH "$HOST" "test -f '$REMOTE_DIST/index.html' && test ! -L '$REMOTE_DIST'" \
  || { echo "$REMOTE_DIST non raggiungibile o inatteso su $HOST" >&2; exit 1; }

set -a; . ./.env; set +a
npm run build:seo

# Un prerender incompleto non deve arrivare online.
for f in index.html sitemap.xml magazine.html auto-noleggio-milano.html; do
  [ -s "dist/$f" ] || { echo "Build incompleta: manca dist/$f" >&2; exit 1; }
done

echo "Carico su $HOST..."
COPYFILE_DISABLE=1 tar -czf - -C dist . | $SSH "$HOST" "set -e
  mkdir '$REMOTE_DIST.new-$STAMP'
  tar -xzf - -C '$REMOTE_DIST.new-$STAMP'
  test -s '$REMOTE_DIST.new-$STAMP/index.html'
  chmod -R a+rX '$REMOTE_DIST.new-$STAMP'
  mv '$REMOTE_DIST' '$REMOTE_DIST.bak-$STAMP'
  mv '$REMOTE_DIST.new-$STAMP' '$REMOTE_DIST'"

ENTRY="$(sed -n 's/.*src="\(\/assets\/index-[^"]*\.js\)".*/\1/p' dist/index.html | head -1)"
if [ -n "$ENTRY" ] && curl -fsS "https://moviq.it/?v=$STAMP" | grep -q "$ENTRY"; then
  echo "Online: https://moviq.it"
else
  echo "ATTENZIONE: moviq.it non mostra ancora la nuova versione, controlla." >&2
fi
echo "Per tornare indietro, sul server:"
echo "  mv $REMOTE_DIST $REMOTE_DIST.ko-$STAMP && mv $REMOTE_DIST.bak-$STAMP $REMOTE_DIST"

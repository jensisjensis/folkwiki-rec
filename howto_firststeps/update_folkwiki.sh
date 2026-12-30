#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
PYTHON="${PYTHON:-python3}"

cd "$SCRIPT_DIR"

echo "Schritt 1/3: FolkWiki-ABC-Daten abrufen und SQLite/JSONL aktualisieren..."
"$PYTHON" "$SCRIPT_DIR/step1_folkwiki_sqlite_export.py" \
    --db "$SCRIPT_DIR/folkwiki_abc.sqlite3" \
    --output "$SCRIPT_DIR/folkwiki_abc.jsonl" \
    "$@"

echo
echo "Schritt 2/3: Relevante Tunes als ABC-Datei exportieren..."
"$PYTHON" "$SCRIPT_DIR/step2_export_abc.py" \
    "$SCRIPT_DIR/folkwiki_abc.sqlite3"

echo
echo "Schritt 3/3: FolkFriend-JSON-Dateien erstellen..."
"$PYTHON" "$SCRIPT_DIR/step3_mache_folkfriend_json.py" \
    "$SCRIPT_DIR/folkwiki_relevant.abc"

echo
echo "Fertig. Erzeugte Dateien:"
echo "  $SCRIPT_DIR/folkfriend-non-user-data.json"
echo "  $SCRIPT_DIR/nud-meta.json"

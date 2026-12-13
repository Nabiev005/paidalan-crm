#!/usr/bin/env bash
# Маалымат базасынын шифрленген бэкабы.
# Керектүү өзгөрмөлөр:
#   DATABASE_URL       — PostgreSQL туташуусу (Neon'до түз/direct URL колдонуңуз)
#   BACKUP_PASSPHRASE  — шифрлөө сырсөзү (GPG AES-256)
# Кошумча:
#   BACKUP_DIR         — бэкаптар папкасы (демейки: ./backups)
#   BACKUP_KEEP_DAYS   — канча күн сакталат (демейки: 14)
#
# Калыбына келтирүү:
#   gpg --batch --passphrase "$BACKUP_PASSPHRASE" -d paidalan-XXXX.sql.gz.gpg | gunzip | psql "$DATABASE_URL"
set -euo pipefail

: "${DATABASE_URL:?DATABASE_URL коюлган эмес}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE коюлган эмес}"

BACKUP_DIR="${BACKUP_DIR:-./backups}"
KEEP_DAYS="${BACKUP_KEEP_DAYS:-14}"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$BACKUP_DIR/paidalan-$STAMP.sql.gz.gpg"

mkdir -p "$BACKUP_DIR"
umask 077

# Prisma'нын ?schema=public параметрин pg_dump түшүнбөйт
PG_URL="${DATABASE_URL%%\?schema=*}"

pg_dump --no-owner --no-privileges "$PG_URL" \
  | gzip -9 \
  | gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase "$BACKUP_PASSPHRASE" -o "$FILE"

SIZE="$(du -h "$FILE" | cut -f1)"
echo "Бэкап даяр: $FILE ($SIZE)"

find "$BACKUP_DIR" -name 'paidalan-*.sql.gz.gpg' -mtime +"$KEEP_DAYS" -delete

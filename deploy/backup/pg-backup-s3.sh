#!/usr/bin/env bash
set -euo pipefail

# Automated PostgreSQL backup to AWS S3 with server-side encryption.
# Usage:
#   S3_BUCKET=my-invoicexd-backups ./pg-backup-s3.sh
# Optional:
#   ENV_FILE=/home/ubuntu/InvoiceStudio/backend/.env
#   S3_PREFIX=postgres/daily
#   KMS_KEY_ID=arn:aws:kms:... (uses AES256 if unset)

ENV_FILE="${ENV_FILE:-/home/ubuntu/InvoiceStudio/backend/.env}"
S3_PREFIX="${S3_PREFIX:-postgres/daily}"
BACKUP_DIR="${BACKUP_DIR:-/tmp/invoicexd-backups}"
TIMESTAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DUMP_FILE="${BACKUP_DIR}/invoicexd-${TIMESTAMP}.dump"

if [ -z "${S3_BUCKET:-}" ]; then
  echo "ERROR: S3_BUCKET is required" >&2
  exit 1
fi

if [ ! -f "${ENV_FILE}" ]; then
  echo "ERROR: ENV_FILE not found: ${ENV_FILE}" >&2
  exit 1
fi

DATABASE_URL="$(grep -E '^DATABASE_URL=' "${ENV_FILE}" | head -n1 | cut -d= -f2- | sed 's/^"//;s/"$//')"
if [ -z "${DATABASE_URL}" ]; then
  echo "ERROR: DATABASE_URL missing in ${ENV_FILE}" >&2
  exit 1
fi

mkdir -p "${BACKUP_DIR}"
chmod 700 "${BACKUP_DIR}"

cleanup() {
  rm -f "${DUMP_FILE}"
}
trap cleanup EXIT

echo "Creating compressed PostgreSQL dump..."
pg_dump --format=custom --no-owner --no-acl "${DATABASE_URL}" --file="${DUMP_FILE}"
chmod 600 "${DUMP_FILE}"

S3_URI="s3://${S3_BUCKET}/${S3_PREFIX}/invoicexd-${TIMESTAMP}.dump"
if [ -n "${KMS_KEY_ID:-}" ]; then
  aws s3 cp "${DUMP_FILE}" "${S3_URI}" --sse aws:kms --sse-kms-key-id "${KMS_KEY_ID}" --only-show-errors
else
  aws s3 cp "${DUMP_FILE}" "${S3_URI}" --sse AES256 --only-show-errors
fi

echo "Backup uploaded successfully to ${S3_URI}"

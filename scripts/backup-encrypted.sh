#!/usr/bin/env bash
# Run with the private Blob credential supplied by the job's secret manager.
set -euo pipefail
umask 077

if [[ $# -ne 3 ]]; then
  printf 'Usage: %s <expected-blob-store-id> <encrypted-backup-directory> <gpg-recipient-fingerprint>\n' "$0" >&2
  exit 2
fi

expected_store=${1#store_}
destination=$2
recipient=$3
token=${BLOB_READ_WRITE_TOKEN:-}

if [[ ! $token =~ ^vercel_blob_rw_([[:alnum:]]+)_ ]] ||
   [[ ${BASH_REMATCH[1],,} != "${expected_store,,}" ]]; then
  printf 'The Blob credential does not match the expected backup source.\n' >&2
  exit 2
fi
if [[ ! -d $destination || ! $recipient =~ ^([[:xdigit:]]{40}|[[:xdigit:]]{64})$ ]]; then
  printf 'Provide an existing backup directory and a full GPG recipient fingerprint.\n' >&2
  exit 2
fi
gpg --batch --no-tty --list-keys "$recipient" >/dev/null

project_root=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
temp_root=$(mktemp -d)
partial=
cleanup() {
  if [[ -n $partial ]]; then rm -f -- "$partial"; fi
  rm -rf -- "$temp_root"
}
trap cleanup EXIT
trap 'exit 130' INT
trap 'exit 143' TERM

node "$project_root/scripts/store-admin.mjs" backup --target vercel-blob --out "$temp_root/archive"
partial=$(mktemp -- "$destination/.butterflies-backup.XXXXXXXX")
tar -C "$temp_root/archive" -czf - . |
  gpg --batch --no-tty --trust-model always --recipient "$recipient" --encrypt >"$partial"
test -s "$partial"
archive="$destination/butterflies-$(date -u +%Y%m%dT%H%M%SZ)-${partial##*.}.tar.gz.gpg"
ln -- "$partial" "$archive"
printf 'Encrypted backup written to %s\n' "$archive"

# Backups, restore and data deletion

The shop's system of record is the private Blob store: orders, payment proofs, leads, content
overrides, media and connector settings. `lib/orders/store.ts` picks Vercel Blob, Netlify
Blobs or `.data/` at runtime. `scripts/store-admin.mjs` speaks the same key layout.

## Targets

| Measure | Target |
| --- | --- |
| RPO (most data you can lose) | 24 hours |
| RTO (time to be back) | 1 hour |
| Backup location | off the Vercel account — external drive, another provider, or an encrypted archive |
| Restore test | quarterly, into a throwaway directory, never straight into production |
| Deletion request | acknowledged within 7 days, executed after identity check |

## Commands

```bash
pnpm store:list                                   # driver + counts
pnpm store:backup --out .backups/2026-12-02       # all keys + manifest.json
pnpm store:restore --from .backups/2026-12-02     # dry run
pnpm store:restore --from .backups/2026-12-02 --yes
pnpm store:delete --email someone@example.com     # dry run
pnpm store:delete --email someone@example.com --yes
```

For a local filesystem store, point it at any directory with `--data <dir>` (handy for a
restore drill). For Vercel Blob, the script uses `BLOB_READ_WRITE_TOKEN` / `BLOB_STORE_ID`
from the environment; there is no `--data` in that mode.

## Scheduling

Pick one and write it down:

```cron
# Owner's machine, daily 02:10, keeps 30 days
10 2 * * * cd ~/Documents/GitHub/butterflies-at-work && BLOB_READ_WRITE_TOKEN=… pnpm store:backup --out ~/backups/baw/$(date +\%F) && find ~/backups/baw -maxdepth 1 -type d -mtime +30 -exec rm -rf {} +
```

Or a GitHub Action with the Blob token as a secret, uploading the archive as an artifact or
to another storage provider. Either way, the backup must leave the Vercel account.

## Restore drill (quarterly)

```bash
pnpm store:backup --out /tmp/baw-drill
mkdir -p /tmp/baw-restore
pnpm store:restore --from /tmp/baw-drill --data /tmp/baw-restore --yes
pnpm store:list --data /tmp/baw-restore     # counts must match
```

Do not drill against production. A restore that overwrites live orders is worse than no
backup.

## POPIA deletion

1. Verify the request came from the email/phone on the order or lead.
2. Run the dry run and read the list back to the customer if anything looks wrong.
3. Run with `--yes`. It deletes the order JSON, every proof blob under that order, and any
   lead with the same email/phone. Pseudonymous analytics counters are left alone.
4. Record the date, the identifier and what was deleted (not the content) for your POPIA file.

Backups are a complication: a deleted record may still exist in yesterday's archive. Either
rotate backups out within your stated retention window, or document that archives are kept for
disaster recovery only and are not used for any other purpose.

## What is not backed up

- Vercel environment variables (keep a sealed copy in a password manager).
- The domain's DNS records (export the zone before a nameserver move).
- Content defaults in `content/` — those are in git, which is the backup.

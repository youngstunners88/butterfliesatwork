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
pnpm store:list --data /path/to/local-data
pnpm store:backup --data /path/to/local-data --out /path/to/new-archive
pnpm store:restore --from /path/to/new-archive --data /path/to/restore
pnpm store:restore --from /path/to/new-archive --data /path/to/restore --yes
pnpm store:list --target vercel-blob
pnpm store:delete --target vercel-blob --email someone@example.test # dry run
```

An explicit `--data <dir>` always uses the filesystem. Restore always requires a
destination. When Blob configuration is inherited, all commands require an explicit
filesystem or Blob target.
For private Vercel Blob use `--target vercel-blob` with a read-write token for the intended store
or scoped OIDC credentials and its store ID. The dry run identifies the destination and validates
archive paths, sizes and checksums. Older manifests support size checks for entries without a
checksum. For an approved remote restore, verify the displayed store ID and add both `--yes` and
`--confirm-remote-restore`. The CLI supports filesystem and private Vercel Blob stores.

Quiesce writers during backup and restore. Keep archive and local destination directories private,
separate and under your control. Restore overwrites matching keys, and a storage failure can leave
an incomplete restore. Confirm counts and representative proof downloads before reopening writes.

## Scheduling

Assign a recovery owner and approve the backup destination, schedule and rotation window before
enabling automation. Use encryption and keep the archive off the Vercel account. Provide a
store-scoped credential through the job's secret manager. Archives can contain customer data and
credential material, including private order links and runtime owner settings.


The scheduler can invoke the encrypted backup command below with a store-scoped
`BLOB_READ_WRITE_TOKEN` from its secret manager. Import the recovery owner's
public GPG key and verify its full fingerprint through a trusted channel. Use
Node 22 and a private, off-Vercel destination directory.

```bash
bash scripts/backup-encrypted.sh <expected-store-id> <off-vercel-directory> <gpg-fingerprint>
```

The command checks the source store ID, stages the archive privately, and
publishes the encrypted file after encryption succeeds. It does not rotate
archives. Apply the approved backup retention policy at the destination.
For verification, decrypt a copy into a private working directory and run
the restore command without write confirmation to validate the manifest and hashes.

## Restore drill (quarterly)

Run `node --test scripts/store-admin.test.mjs` on Node 22. It creates synthetic orders and proofs
in temporary directories and verifies their restored bytes. For a hosted drill, use an approved
synthetic source and a dedicated empty private target with its own scoped credentials, compare
the store ID before restoring, and verify owner-only proof downloads against the restored fixture.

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

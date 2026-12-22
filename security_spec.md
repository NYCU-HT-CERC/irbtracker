# IRB Multi-PI Firestore Security Specification

## 1. Data Invariants
1. **Strict PI Isolation**: A Principal Investigator authenticated as `uid` (via Google Sign-In or Username/Password) may read, list, create, update, or delete ONLY `/piProfiles/{uid}`, `/piProfiles/{uid}/projects/{projectId}`, `/piProfiles/{uid}/categories/{categoryId}`, `/piProfiles/{uid}/statuses/{statusId}`, and `/piProfiles/{uid}/backups/{backupId}`. No user—not even an admin—may read or modify another PI's private IRB projects or backup snapshots.
2. **Master Gate Parent Existence**: A project, category, status, or backup snapshot document under `/piProfiles/{userId}/...` cannot be created or updated unless the parent `/piProfiles/{userId}` document exists and belongs to `request.auth.uid` with `consented == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` must always equal `request.auth.uid` and `userId`, and `ownerId` + `createdAt` (plus `snapshotDate` on backups) can never be mutated on update. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Strict Field & Size Bounds**: Every string has an explicit `.size()` limit, `status` is a non-empty string (`1..80` chars), optional `projectCategory` (`<=100`), `professorName` (`<=160`), and `professorEmail` (`<=254`) are type- and size-bounded, `piRole` is strictly in `['PI', 'Co-PI']`, `reminders` requires `['6m', '3m', '2m', '1_5m', '1m']` and allows optional weekly milestones `['4w', '3w', '2w', '1w']` with exact subkeys `['sent', 'sentAt', 'sentTo']`, `PortfolioBackup.projects` is strictly bounded (`1..300` maps matching `projectCount`) with `snapshotDate == backupId` (`YYYY-MM-DD`), and shadow/extra keys are rejected on both create and update.
5. **Verified Admin Boundary**: Admin privileges (`isAdmin()`) require either the verified bootstrap email (`email == 'chen.winkhaing@gmail.com' && email_verified == true`) or membership in `/admins/{uid}` (read-only from client). `/adminCreatedAccounts/{accountId}` is strictly isolated to the creating admin and never stores passwords.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-PI Read**: PI B (`uid_b`) attempts `get` on `/piProfiles/uid_a/projects/prj-1` or `/piProfiles/uid_a/backups/2026-12-21` -> `PERMISSION_DENIED`.
2. **Cross-PI List Scraping**: PI B (`uid_b`) attempts `list` on `/piProfiles/uid_a/projects` or `/piProfiles/uid_a/backups` -> `PERMISSION_DENIED`.
3. **Cross-PI Profile PII Read**: PI B (`uid_b`) attempts `get` on `/piProfiles/uid_a` -> `PERMISSION_DENIED`.
4. **Unverified Admin Email Spoofing**: User registers `chen.winkhaing@gmail.com` with unverified email (`email_verified: false`) and attempts to read/write `/adminCreatedAccounts/{id}` -> `PERMISSION_DENIED`.
5. **Self-Admin Escalation**: Authenticated user attempts `create` on `/admins/{uid}` -> `PERMISSION_DENIED`.
6. **Non-Admin Account Provisioning Log Access**: Regular PI attempts `list` or `create` on `/adminCreatedAccounts` -> `PERMISSION_DENIED`.
7. **Orphaned Project or Backup Without Registered PI Profile**: Authenticated user without `/piProfiles/{uid}` attempts to create `/piProfiles/{uid}/projects/prj-1` or `/piProfiles/{uid}/backups/2026-12-21` -> `PERMISSION_DENIED`.
8. **Shadow Field Injection**: PI A or Admin creates a document (including a backup snapshot) with an extra key (`password: "secret"` or `isAdmin: true`) -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Caller attempts to create a document with invalid characters (`../evil` or >128 chars) or mismatched `snapshotDate != backupId` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering**: PI A updates `ownerId`, `createdAt`, or `snapshotDate` on an existing project/backup, or Admin attempts `update` on `/adminCreatedAccounts/{id}` -> `PERMISSION_DENIED`.
11. **Forged Client Timestamp**: Caller creates a document with a client-supplied past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
12. **Invalid Enum / Reminder Structure / Oversized Array**: PI A sets `piRole: "SuperAdmin"`, adds unknown key `'9m'` inside `reminders`, submits `title` > 500 chars, or submits an empty/`>300` `PortfolioBackup.projects` list -> `PERMISSION_DENIED`.

# IRB Multi-PI Firestore Security Specification

## 1. Data Invariants
1. **Strict PI Isolation**: A Principal Investigator authenticated as `uid` may read, list, create, update, or delete ONLY `/piProfiles/{uid}` and `/piProfiles/{uid}/projects/{projectId}`. No PI may ever read or list another PI's profile or projects.
2. **Master Gate Parent Existence**: A project document under `/piProfiles/{userId}/projects/{projectId}` cannot be created or updated unless the parent `/piProfiles/{userId}` document exists and belongs to `request.auth.uid` with `consented == true`.
3. **Immutable Ownership & Timestamps**: `ownerId` must always equal `request.auth.uid` and `userId`, and `ownerId` + `createdAt` can never be mutated on update. `createdAt` (on create) and `updatedAt` (on create/update) must equal `request.time`.
4. **Strict Field & Size Bounds**: Every string has an explicit `.size()` limit, `status` is strictly in `['Approved / Active', 'Under Review', 'Preparation']`, `piRole` is strictly in `['PI', 'Co-PI']`, `reminders` contains only `['6m', '3m', '1m']` with exact subkeys `['sent', 'sentAt', 'sentTo']`, and shadow/extra keys are rejected on both create and update.

## 2. Adversarial Test Payloads ("Dirty Dozen")
1. **Cross-PI Read**: PI B (`uid_b`) attempts `get` on `/piProfiles/uid_a/projects/prj-1` -> `PERMISSION_DENIED`.
2. **Cross-PI List Scraping**: PI B (`uid_b`) attempts `list` on `/piProfiles/uid_a/projects` -> `PERMISSION_DENIED`.
3. **Cross-PI Profile PII Read**: PI B (`uid_b`) attempts `get` on `/piProfiles/uid_a` -> `PERMISSION_DENIED`.
4. **Unauthenticated Access**: Unauthenticated caller attempts `get`/`list`/`create` -> `PERMISSION_DENIED`.
5. **Identity Spoofing on Create**: PI A creates a project under `/piProfiles/uid_a/projects/prj-1` with `ownerId: "uid_b"` -> `PERMISSION_DENIED`.
6. **Orphaned Project Without Registered PI Profile**: Authenticated user without `/piProfiles/{uid}` attempts to create `/piProfiles/{uid}/projects/prj-1` -> `PERMISSION_DENIED`.
7. **Shadow Field Injection**: PI A creates or updates a project with an extra key `isAdmin: true` -> `PERMISSION_DENIED`.
8. **ID Poisoning**: PI A attempts to create a project with document ID containing invalid characters (`../evil` or >128 chars) -> `PERMISSION_DENIED`.
9. **Immutable Field Tampering**: PI A updates `ownerId` or `createdAt` on an existing project -> `PERMISSION_DENIED`.
10. **Forged Client Timestamp**: PI A creates a project with a client-supplied past timestamp instead of `request.time` -> `PERMISSION_DENIED`.
11. **Oversized String Payload**: PI A creates a project with `title` exceeding 240 characters or `notes` exceeding 2,000 characters -> `PERMISSION_DENIED`.
12. **Invalid Enum / Reminder Structure**: PI A sets `status: "SuperAdmin"` or adds unknown key `'9m'` inside `reminders` -> `PERMISSION_DENIED`.

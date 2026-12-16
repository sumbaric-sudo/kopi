# Security Specification — Buku Pakar Kopi

## 1. Data Invariants
1. **Identity Integrity**: Every user document (`users/{uid}`) and farm block (`blocks/{blockId}`) must bind its `uid` / `ownerUid` to `request.auth.uid` on creation by a farmer, and `ownerUid` is immutable after creation.
2. **Privilege Escalation Prevention**: A standard user creating or updating `users/{uid}` cannot set `role: "researcher_admin"` or `approvalStatus: "approved"` unless they are already an `isAdmin()` (or bootstrapped verified admin email). Standard users can only create with `role: "farmer_binaan"` and `approvalStatus: "pending"`, and can only update their own identity/UI fields (`displayName`, `fullName`, `villageName`, `farmerGroup`, `detailMode`, `updatedAt`).
3. **Master Gate on Subcollections**: All subcollections under `/blocks/{blockId}` (`fertilization_logs`, `harvest_logs`, `cashbook_entries`, `field_logs`, `hotspot_trees`) validate parent existence and ownership (`get(/databases/$(database)/documents/blocks/$(blockId)).data.ownerUid == request.auth.uid || isAdmin()`).
4. **PII Isolation**: `users/{uid}` contains `email` and personal identity and is strictly readable only by the owner (`request.auth.uid == uid`) or `isAdmin()`. No blanket `isSignedIn()` list/get on `users`.
5. **Strict Key & Timestamp Enforcement**: Every `create` enforces `hasAll` + `hasOnly` and `createdAt == request.time`. Every `update` enforces `affectedKeys().hasOnly(...)` and `updatedAt == request.time` (where applicable).

## 2. The "Dirty Dozen" Adversarial Payloads (Must All Return PERMISSION_DENIED)
1. **Unauthenticated read on `users/{uid}`**: `request.auth == null` -> DENIED.
2. **Cross-user PII read on `users/otherUid`** by non-admin farmer -> DENIED.
3. **Self-promotion on user create**: Farmer sends `{ role: "researcher_admin", approvalStatus: "approved" }` -> DENIED.
4. **Self-approval on user update**: Pending farmer attempts `update` changing `approvalStatus` from `"pending"` to `"approved"` -> DENIED.
5. **Shadow field injection ("Ghost Field")**: Create `blocks/{id}` with extra field `{ isVerifiedAdmin: true }` -> DENIED by `hasOnly(...)`.
6. **Email spoofing without verification**: `email == "pebriadriaantoprasetia@mail.ugm.ac.id"` with `email_verified == false` -> DENIED.
7. **ID poisoning**: Document ID longer than 128 chars or containing `$` / `.` / spaces -> DENIED by `isValidId()`.
8. **Ownership hijacking on block create**: User A creates block with `ownerUid: "user_B"` -> DENIED.
9. **Immutable ownerUid mutation**: User A updates block trying to change `ownerUid` -> DENIED.
10. **Orphaned subcollection write**: Write `harvest_logs` under non-existent `blocks/fakeBlock` -> DENIED by parent `get()` Master Gate.
11. **Non-admin cooperative dues tampering**: Farmer tries to create/update `coop_dues/{dueId}` marking self `"paid"` -> DENIED.
12. **Client timestamp forgery**: Write `blocks/{id}` with backdated `createdAt` not equal to `request.time` -> DENIED.

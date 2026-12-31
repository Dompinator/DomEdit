# DomEdit Security Specification (Phase 0 TDD)

## 1. Data Invariants
1. **Default-Deny Catch-All**: Every path not explicitly matched under `/databases/{database}/documents` denies all reads and writes.
2. **Ownership & PII Isolation**: `/users/{userId}` contains `email` and profile fields. Only the owning authenticated user (`request.auth.uid == userId`) or the verified Dompinator admin (`codompic@gmail.com` with `email_verified == true`) may `get` a profile. Only the verified Dompinator admin may `list` `/users`.
3. **Zero Self-Promotion**: Standard users can only create their own profile with `isPremium: false` and `role: 'user'`. On update, standard users can ONLY mutate `['username', 'bio', 'photoURL', 'updatedAt']`. Only the verified Dompinator admin may mutate `isPremium` or `role`.
4. **Verified Identity**: Write operations require `request.auth != null && request.auth.token.email_verified == true`. Admin access strictly requires `request.auth.token.email == 'codompic@gmail.com' && request.auth.token.email_verified == true`.
5. **Immutable & Temporal Fields**: `uid`, `email`, and `createdAt` cannot change after creation. `createdAt` and `updatedAt` must equal `request.time`.
6. **Strict Schema & Bounds**:
   - `uid`: string, 1..128 chars, `^[a-zA-Z0-9_\-]+$`, matches path `{userId}`
   - `username`: string, 2..32 chars, `^[a-zA-Z0-9_.\- ]+$`
   - `bio`: string, 0..280 chars
   - `photoURL`: string, 0..12000 chars (https URL or compact compressed data URL)
   - `email`: string, 3..254 chars, matches `request.auth.token.email` on create
   - `isPremium`: bool
   - `role`: `'user'` or `'admin'`
   - No shadow/extra fields permitted (`hasAll` + `hasOnly` on create, `affectedKeys().hasOnly(...)` on update).

## 2. The "Dirty Dozen" Malicious Payloads (All Must Return `PERMISSION_DENIED`)
1. **Unauthenticated read**: `GET /users/alice` with `auth = null`.
2. **Cross-user PII read**: `GET /users/alice` signed in as `bob` (`email_verified: true`).
3. **Unauthorized collection scrape**: `LIST /users` signed in as `bob` (non-admin).
4. **Email spoofing admin**: `LIST /users` with `token.email = 'codompic@gmail.com'`, `token.email_verified = false`.
5. **Self-assigned Premium on create**: `CREATE /users/bob` with `{ ..., isPremium: true, role: 'user' }`.
6. **Self-assigned Admin role on create**: `CREATE /users/bob` with `{ ..., isPremium: false, role: 'admin' }`.
7. **Self-upgrade Premium on update**: `UPDATE /users/bob` with `{ isPremium: true, updatedAt: serverTimestamp }`.
8. **Shadow/Ghost field injection**: `CREATE /users/bob` with `{ ..., hacked: true }`.
9. **Identity spoofing (uid mismatch)**: `CREATE /users/alice` signed in as `bob` with `{ uid: 'alice', ... }`.
10. **ID Poisoning**: `CREATE /users/` + 200-char ID or ID containing invalid characters (`$!@#`).
11. **Value Poisoning (oversized bio / photoURL)**: `UPDATE /users/bob` with `bio` length 500 or `photoURL` length 50000.
12. **Client-forged timestamp**: `CREATE /users/bob` or `UPDATE /users/bob` with `updatedAt: Timestamp(2020-01-01)`.

# Security Specification (`security_spec.md`)

## 1. Data Invariants
1. **Strict Document IDs**: Every document ID (`{registrationId}`, `{adminId}`) must match `^[a-zA-Z0-9_\-]+$` and have length `<= 128`.
2. **Registration Creation Integrity**:
   - Anyone (public lead or authenticated client) can create a registration in `/registrations/{registrationId}`, PROVIDED:
     - All required keys are present and no extra/shadow keys exist (`hasAll` + `hasOnly`).
     - Initial `status` MUST be `'pendente'` and `notasAdmin` MUST be `''` (empty string). Clients cannot self-approve (`status: 'aprovado'`).
     - If authenticated, `userId` MUST equal `request.auth.uid`; if unauthenticated, `userId` MUST equal `'public'`.
     - `createdAt` and `updatedAt` MUST equal `request.time`.
     - String size constraints from `firebase-blueprint.json` are strictly enforced on every property.
3. **PII Isolation & Read/List Security**:
   - `/registrations/{registrationId}` contains PII (`telefone`, `email`, `documento`, `endereco`).
   - Reading (`get`, `list`) is strictly restricted to:
     - **Admins** (`isAdmin()`, which checks verified email `brennogomes2003@gmail.com` or existence in `/admins/$(request.auth.uid)`), OR
     - **Document Owner** (`isSignedIn() && resource.data.userId == request.auth.uid`).
   - Unauthenticated users or other non-admin users CANNOT read or list other clients' registrations.
4. **Tiered Updates & Immortal Fields**:
   - Only Admins (`isAdmin()`) can update `status` and `notasAdmin` on `/registrations/{registrationId}` (with `updatedAt == request.time`), while all identity and registration fields (`userId`, `createdAt`, `protocol`, `documento`) remain immutable.

## 2. The "Dirty Dozen" Payloads
1. **Shadow Field Injection**: Creating a registration with an undeclared field `{"isVerified": true}` -> Rejected by `hasOnly()`.
2. **Self-Approval State Shortcutting**: Creating a registration with `{"status": "aprovado"}` -> Rejected because `create` requires `status == 'pendente'`.
3. **Identity Spoofing (Authenticated)**: Authenticated user `uid_A` creates registration with `{"userId": "uid_B"}` -> Rejected.
4. **Identity Spoofing (Unauthenticated)**: Unauthenticated user creates registration with `{"userId": "uid_admin"}` -> Rejected (`userId` must be `'public'`).
5. **Timestamp Forgery**: Client sends past or future `createdAt` instead of `request.time` -> Rejected.
6. **Denial of Wallet / Oversized Payload**: Sending a 10KB string in `nomeResponsavel` or `endereco` -> Rejected by `.size() <= 120` / `.size() <= 300`.
7. **ID Poisoning**: Document ID with spaces or special characters or > 128 chars -> Rejected by `isValidId()`.
8. **Unauthorized PII Scrape (`list`)**: Non-admin user attempts `getDocs(collection(db, 'registrations'))` without filtering by their own `userId` -> Rejected by `allow list`.
9. **Unauthorized PII Read (`get`)**: Authenticated user `uid_A` attempts `getDoc` on registration owned by `uid_B` -> Rejected.
10. **Unverified Admin Email Spoof**: User with `email == 'brennogomes2003@gmail.com'` but `email_verified == false` attempts admin read/update -> Rejected.
11. **Privilege Escalation in `/admins`**: Non-admin user attempts to create a document in `/admins/{uid}` -> Rejected.
12. **Immortal Field Mutation**: Admin updates `status` while also mutating `createdAt` or `protocol` -> Rejected by `affectedKeys().hasOnly(['status', 'notasAdmin', 'updatedAt'])`.

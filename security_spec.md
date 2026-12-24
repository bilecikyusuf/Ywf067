# Security Specification — Sayı Arenası Online & Serbest Dünya 3D

## 1. Data Invariants
1. **Default Deny**: All paths are denied unless explicitly matched.
2. **Authentication**: Supports Google Sign-In and optional Firebase Auth Username/Password (`isSignedIn()`). Zero plaintext passwords are ever stored in Firestore.
3. **Admin RBAC**: Admin privileges (`isAdmin()`) require `request.auth.token.email_verified == true && request.auth.token.email == 'ywf067@gmail.com'`. No client-mutable field or localStorage value grants admin access.
4. **Owner Isolation**: `/userProfiles/{userId}` and `/userHouses/{userId}` are readable/writable strictly by the owning `request.auth.uid` (and readable by verified admin `isAdmin()`). Blanket `list` is forbidden except for `isAdmin()`.
5. **Room Access**: Rooms are keyed by a 6-character uppercase alphanumeric code (`^[A-Z0-9]{6}$`). Blanket `list` on `/rooms` is forbidden except for `isAdmin()`.
6. **Master Gate**: Players and blocks subcollections require the parent `/rooms/{roomId}` document to exist. Blocks require the caller to be a current member of `/rooms/{roomId}/players/{request.auth.uid}`.
7. **Terminal State Locking**: Once a room reaches `status == 'closed'`, no further updates are permitted.
8. **Strict Temporal Integrity**: `createdAt` and `updatedAt` must equal `request.time`.
9. **Bounds & Strict Keys**: Every string enforces `.size()` and regex/enum guards. Every coordinate is bounded within the expanded open world (`x,z` in `[-180, 180]`, `y` in `[0, 20]`).

## 2. The "Dirty Dozen" Attack Payloads (All MUST return `PERMISSION_DENIED`)
1. Unauthenticated write to `/rooms/ABC123` or `/userProfiles/u1`.
2. Reading or overwriting another user's `/userProfiles/otherUid` or `/userHouses/otherUid`.
3. Injecting `isAdmin: true` or `password: "1234"` into `UserProfile`.
4. Non-admin listing all `/userProfiles` or `/rooms`.
5. Room creation with spoofed `hostUid != request.auth.uid`.
6. Room creation with invalid ID length (`rooms/aaaaaaaaaaaaaaaaaaaa`).
7. Updating another player's `/rooms/ABC123/players/otherUid`.
8. Player coordinate poisoning (`x: 999999`).
9. Updating a closed room (`existing().status == 'closed'`).
10. Placing a block without joining `/players/{uid}` first.
11. Invalid hex color injection (`"red;drop"`).
12. Client-spoofed `createdAt` / `updatedAt` timestamp not equal to `request.time`.

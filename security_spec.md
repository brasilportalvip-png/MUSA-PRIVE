# Security Specification for Musa Privê

## Data Invariants
1. A profile MUST belong to the authenticated user who created it (`userId == request.auth.uid`).
2. Users can only read their own data in the `users` collection.
3. Profiles are public for reading, but only owners can modify them.
4. VIP status can only be modified by the system (via webhook/admin) or viewed by the user.

## The Dirty Dozen Payloads (Rejection Tests)
1. Creating a profile with a stolen `userId`.
2. Creating a profile with a 1MB string in the `name` field.
3. Updating a profile's `isVip` field manually as a user.
4. Reading another user's document in the `users` collection.
5. Deleting a profile owned by another user.
6. Creating a user document with a self-assigned `vipStatus` of 'PREMIUM'.
7. Updating a profile with an invalid document ID (e.g., path traversal characters).
8. Injecting a "Ghost Field" (e.g., `isAdmin: true`) into a profile update.
9. Modifying the `createdAt` timestamp of an existing profile.
10. Creating a profile without a `name`.
11. Listing the `users` collection (blanket read).
12. Updating the `phone` field with an array instead of a string.

[Rules implementation follows in firestore.rules]

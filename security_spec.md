# Exposé+ Security Specification (Phase 0)

## 1. Data Invariants
1. A student cannot set `role: "admin"` or claim another user's `uid` on `/users/{userId}` creation or update.
2. Only verified `abdoulhamidmoussa268@gmail.com` (`email_verified == true`) holds `isAdmin()` privileges.
3. A student cannot elevate `subscriptionStatus` to `"active"` without atomically claiming an `"available"` code in `/activationCodes/{codeId}` via `getAfter(...)`.
4. A student cannot grant themselves `paidCredits` without atomically creating a matching `/transactions/{txId}` record owned by their `uid`.
5. An exposé in `/exposes/{exposeId}` must always belong to `request.auth.uid` on creation and cannot be listed or read by other students.
6. Students cannot list `/activationCodes` or `/promotions` or `/users` (preventing scraping of unused vouchers or PII).
7. Optional third-party API keys in `/adminSecrets/{secretId}` are readable and writable strictly by `isAdmin()`.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Admin Role Escalation on Signup**: Student creates `/users/u1` with `role: "admin"`.
2. **Email Spoofing Attack**: User with `email: "abdoulhamidmoussa268@gmail.com"` and `email_verified: false` tries to list `/activationCodes`.
3. **Self-Subscription Forgery**: Student updates `/users/u1` setting `subscriptionStatus: "active"` without a valid `activationCode` atomic claim.
4. **Shadow Field Injection**: Student updates `/users/u1` with an extra ghost field `{ isVip: true }`.
5. **Cross-User PII Read**: Student `u2` calls `get` on `/users/u1`.
6. **Voucher Scraping**: Student `u1` calls `list` on `/activationCodes`.
7. **Reuse Used Voucher**: Student `u2` tries to claim an activation code whose `status == "used"`.
8. **Fake Free Credit Reset**: Student updates `/users/u1` setting `freeExposesRemaining: 5`.
9. **Unauthorized Expose Read**: Student `u2` tries to `get` or `list` `/exposes` owned by `u1`.
10. **Moderation Bypass**: Student updates `/exposes/e1` setting `moderationStatus: "approved"`.
11. **Admin Secret Exfiltration**: Student `u1` calls `get` on `/adminSecrets/providers`.
12. **ID Poisoning**: Attacker attempts `create` on `/exposes/` with a 1500-char invalid ID containing spaces/slashes.

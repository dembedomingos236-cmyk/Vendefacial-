# Security Specification — VENDEFÁCIL AI (Phase 0)

## 1. Data Invariants
1. **Strict Tenant Isolation**: Every `businesses`, `products`, `product_history`, `sales`, `expenses`, `customers`, `ai_usage`, and `ai_conversations` document MUST carry `ownerId == request.auth.uid`. No merchant may read, list, update, or delete another merchant's private records.
2. **Verified Identity Mandate**: Authenticated writes require `request.auth.token.email_verified == true`.
3. **Public Catalog vs. Private Financials**: Shoppers on `/stores/{storeId}` and `/stores/{storeId}/catalog/{productId}` only access published storefront metadata and public `salePrice`/`inStock`. Private `costPrice`, margins, expenses, and customer CRM lists remain strictly unreadable to the public.
4. **Privilege Escalation Prevention**: Users creating or updating `/users/{userId}` can NEVER elevate their own `plan`, `aiCredits`, or `status` beyond `FREE` / initial defaults unless performed by a verified `FINANCE`, `ADMIN`, or `SUPER_ADMIN` team member during approved payment review.
5. **RBAC Hierarchy Protection**:
   - `SUPER_ADMIN` is bootstrapped solely via verified email `dembedomingos236@gmail.com` or an existing `SUPER_ADMIN` document in `admin_roles`.
   - No `ADMIN`, `MARKETING`, `SUPPORT`, or `FINANCE` member can promote themselves or anyone else to `SUPER_ADMIN`, nor assign roles outside `SUPER_ADMIN` authority.
6. **Payment Integrity**: Users can only submit `payments` with `status == 'pending'`. Only `FINANCE`, `ADMIN`, or `SUPER_ADMIN` may transition `status` to `'approved'` or `'rejected'`, and approved/rejected payments are terminally locked against user tampering.
7. **Temporal & ID Integrity**: All document IDs match `^[a-zA-Z0-9_\-]+$` (`<= 128` chars), and `createdAt` / `updatedAt` must equal `request.time` via `serverTimestamp()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection on User Profile**: `{ "uid": "u1", "plan": "BUSINESS", "aiCredits": 99999, "isAdmin": true }` -> **MUST DENY** (`hasOnly` + `plan == 'FREE'` on create, immutable `plan`/`aiCredits` on user update).
2. **Cross-Tenant Product Read/List**: Merchant B lists `/products` without `where('ownerId', '==', B)` -> **MUST DENY** (`allow list` checks `resource.data.ownerId == request.auth.uid`).
3. **Self-Promotion to SUPER_ADMIN**: Authenticated `ADMIN` writes `/admin_roles/self` with `{ "role": "SUPER_ADMIN" }` -> **MUST DENY**.
4. **Unverified Email Spoofing**: User with `email: "dembedomingos236@gmail.com"` and `email_verified: false` tries to read `admin_logs` -> **MUST DENY**.
5. **Fake Approved Payment**: Merchant creates `/payments/p1` with `{ "status": "approved", "amount": 5000 }` -> **MUST DENY** (`status == 'pending'` required on create).
6. **Post-Approval Payment Tampering**: Merchant updates an `approved` payment's `amount` or `targetPlan` -> **MUST DENY** (terminal state lock + owner cannot alter status/amount).
7. **ID Poisoning / Resource Exhaustion**: Client creates `/products/<2KB_string>` -> **MUST DENY** (`isValidId` max 128 chars).
8. **Orphaned Business Sub-Record**: Merchant creates `/products/p1` referencing a `businessId` owned by another user -> **MUST DENY** (`get(/businesses/$(businessId)).data.ownerId == request.auth.uid`).
9. **Immutable Owner Tampering**: Merchant updates `/sales/s1` changing `ownerId` or `createdAt` -> **MUST DENY**.
10. **Audit Log Forgery / Deletion**: `SUPPORT` or merchant attempts to delete or edit `/admin_logs/l1` -> **MUST DENY** (logs are append-only by verified staff).
11. **Guest Reading Store Orders**: Unauthenticated visitor queries `/orders` -> **MUST DENY** (`allow list` restricted to `ownerId` or staff).
12. **Client Timestamp Forgery**: Client creates `/expenses/e1` with `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time` -> **MUST DENY**.

## 3. Business Community (`Comunidade de Negócios`) Invariants
1. **Anti-Impersonation**: Normal users creating `business_ideas` or `business_idea_comments` MUST set `authorId == request.auth.uid`, `isEditorial == false` (except deterministic sentinel seed IDs `editorial_idea_01`..`editorial_idea_10` which strictly lock `authorId == 'vendefacil_team'` and `authorName == 'Equipa VENDEFÁCIL AI'`), and cannot update or delete another user's or editorial content.
2. **Atomic Deterministic Counters**: `business_idea_likes`, `business_idea_bookmarks`, and `business_idea_reports` enforce deterministic IDs (`<ideaId>_<uid>`) and atomic `existsAfter` / `!existsAfter` validation on `likesCount`, `bookmarksCount`, and `reportsCount`, preventing double-liking or counter inflation.
3. **Zero PII Exposure**: Community documents expose only public display `authorName` and optional `authorBusinessName`, never `email`, `phone`, or financial metrics.


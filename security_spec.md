# MERLOO STORE — Security Specification (Phase 0)

## 1. Data Invariants
1. Only authenticated users verified against `/admins/{uid}` or the bootstrapped SUPER ADMIN email (`carlhenrycharlot887@gmail.com` with `email_verified == true`) can create, edit, or delete products, categories, photos, variations, inventory, or store settings.
2. Customers can never read another customer's PII (`/users/{uid}/private/info`), orders, payments, delivery info, favorites, or shopping cart.
3. Customers cannot self-assign `role: 'admin'` or `'super_admin'` in `/admins/{uid}` or `/users/{uid}`.
4. Customers creating an order must start with `orderStatus == 'pending'` and `paymentStatus` in `['pending', 'submitted', 'cod_pending']` — never `'approved'`, `'confirmed'`, or `'delivered'`.
5. Customers creating a payment record can never set `status == 'approved'` or fill `reviewedBy`.
6. Only verified administrators (CARL or MERLOO) can approve/reject payments or transition order statuses.
7. Only SUPER ADMIN (CARL) can create/modify/revoke administrator records (`/admins/{uid}`) and admin invitations (`/adminInvitations/{inviteId}`). MERLOO can claim her own pending invitation ONLY when her verified Auth email matches the email configured by CARL.
8. All uploaded product photos live in `/productPhotos/{photoId}` with bounded URL/data-URI size (`<= 350000` chars) and valid parent `productId`.
9. Every timestamp (`createdAt`, `updatedAt`) on writes must equal `request.time` (server timestamp).
10. Document IDs match `^[a-zA-Z0-9_\-]+$` with length `<= 128` (or `<= 200` for composite favorite IDs).
11. Once an order reaches a terminal status (`delivered` or `cancelled`), non-admins cannot modify it.
12. All `list` queries on private collections (`/orders`, `/payments`, `/deliveries`, `/favorites`) enforce `resource.data.userId == request.auth.uid || isAdmin()`.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Privilege Escalation**: Customer writes `{ uid: "cust1", name: "Hacker", email: "h@x.com", role: "super_admin", invitedBy: "cust1", createdAt: serverTime }` to `/admins/cust1`. -> `PERMISSION_DENIED`.
2. **Email Spoofing**: Unverified account with `email: "carlhenrycharlot887@gmail.com"` and `email_verified: false` writes to `/products/p1`. -> `PERMISSION_DENIED`.
3. **Auto-Approved Payment**: Customer creates `/payments/pay1` with `status: "approved"`. -> `PERMISSION_DENIED`.
4. **Confirmed Order Bypass**: Customer creates `/orders/ord1` with `orderStatus: "confirmed"`, `paymentStatus: "approved"`. -> `PERMISSION_DENIED`.
5. **Shadow Update / Ghost Field**: Customer updates `/users/cust1/private/info` adding `isAdmin: true`. -> `PERMISSION_DENIED`.
6. **Cross-User PII Read**: Customer A reads `/users/custB/private/info`. -> `PERMISSION_DENIED`.
7. **Unauthorized Product Mutation**: Regular customer deletes or updates `/products/p1` price to `0`. -> `PERMISSION_DENIED`.
8. **Blanket Order Scraping**: Regular customer runs `list` query on `/orders` without `where('userId', '==', uid)`. -> `PERMISSION_DENIED`.
9. **ID Poisoning**: Attacker creates `/products/<1500-char string>` or `/products/bad$id`. -> `PERMISSION_DENIED`.
10. **Forged Timestamp**: Client writes `createdAt: "2020-01-01T00:00:00Z"` instead of `request.time`. -> `PERMISSION_DENIED`.
11. **Value Poisoning**: Admin/Customer updates `price` to a string `"free"` or negative number `-100`. -> `PERMISSION_DENIED`.
12. **Payment Settings Hijack**: Regular customer updates `/settings/public` changing `moncashNumber`. -> `PERMISSION_DENIED`.

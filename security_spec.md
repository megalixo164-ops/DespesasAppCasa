# Security Specification (Phase 0: Payload-First Security TDD) - CasaEmDia

## 1. Data Invariants

1. **Master Gate & Relational Consistency**:
   - Every `WorkspaceMember` (`/workspaces/{workspaceId}/members/{memberId}`) and `Expense` (`/workspaces/{workspaceId}/expenses/{expenseId}`) belongs to a parent `Workspace` (`/workspaces/{workspaceId}`).
   - Single-document access and mutations (`get`, `create`, `update`, `delete`) on `members` and `expenses` require verifying that the parent `Workspace` exists and that `request.auth.uid` is present in the parent workspace's `memberUids`.
2. **Strict Schema & Anti-Update-Gap**:
   - Every write operation (`create` and `update`) invokes `isValidWorkspace`, `isValidWorkspaceMember`, `isValidExpense`, or `isValidWorkspaceInvite` first, enforcing `keys().hasAll(...)` and `keys().hasOnly(...)` along with strict type, length, and regex boundaries.
   - Updates are partitioned into explicit named actions using `incoming().diff(existing()).affectedKeys().hasOnly(...)`.
3. **Identity & Temporal Integrity**:
   - All writes require a verified Google account (`request.auth != null && request.auth.token.email_verified == true`).
   - `ownerId`, `createdByUid`, and `invitedByUid` must match `request.auth.uid` on creation and remain immutable on update.
   - `createdAt`, `updatedAt`, and `joinedAt` must match `request.time` on creation, and `updatedAt` must match `request.time` on update (`createdAt` / `joinedAt` are immutable).
4. **Secure List Queries**:
   - Every `allow list` rule validates `resource.data` directly (`request.auth.uid in resource.data.memberUids` or verified email match on `invites`) without delegating filtering to the client and without executing `get()` inside `list`.
5. **Terminal State Locking**:
   - Once a `WorkspaceInvite` reaches `status == 'accepted'` or `status == 'declined'`, no further updates are permitted.

## 2. The "Dirty Dozen" Payloads

1. **Shadow Field Injection on Workspace**:
   `{ "name": "Nossa Casa", "icon": "home", "ownerId": "uid_1", "memberUids": ["uid_1"], "createdAt": "SERVER_TIME", "updatedAt": "SERVER_TIME", "isAdmin": true }` -> Rejected by `hasOnly`.
2. **Identity Spoofing on Workspace Creation**:
   `{ "name": "Nossa Casa", "icon": "home", "ownerId": "victim_uid", "memberUids": ["victim_uid"], "createdAt": "SERVER_TIME", "updatedAt": "SERVER_TIME" }` -> Rejected because `ownerId != request.auth.uid`.
3. **Unverified Email Write Attempt**:
   User with `email_verified: false` attempting to create a workspace or accept an invite -> Rejected by `isVerifiedUser()`.
4. **Path ID Poisoning (1.5KB Junk ID)**:
   Creating `/workspaces/invalid$id!with*special*chars` -> Rejected by `isValidId(workspaceId)`.
5. **Unbounded Array / Type Poisoning on `memberUids`**:
   `memberUids` with 15 items or non-string first element `[12345]` -> Rejected by `size() >= 1 && size() <= 10 && data.memberUids[0] is string`.
6. **Orphaned Expense Creation**:
   Creating `/workspaces/non_existent_ws/expenses/exp_1` -> Rejected by Master Gate `exists()` / `get()` check on parent workspace.
7. **Negative or Zero Expense Amount**:
   Creating an expense with `amountCents: -500` or `amountCents: 0` -> Rejected by `data.amountCents is int && data.amountCents > 0 && data.amountCents <= 1000000000`.
8. **Invalid Category Enum on Expense**:
   Creating an expense with `category: "crypto_gambling"` -> Rejected by `data.category in ['housing', 'electricity', 'water', 'internet', 'groceries', 'gas', 'condo', 'other']`.
9. **Immortal Field Mutation on Expense Update**:
   Updating `createdByUid` or `createdAt` on an existing expense -> Rejected by `affectedKeys().hasOnly(...)` and immutability guard `incoming().createdByUid == existing().createdByUid`.
10. **Client Timestamp Forgery**:
    Creating an expense with `createdAt` set to a past timestamp instead of `request.time` -> Rejected by `incoming().createdAt == request.time`.
11. **Terminal State Re-opening on Invite**:
    Updating an invite whose `existing().status == 'accepted'` back to `'pending'` -> Rejected by Terminal State Lock `existing().status == 'pending'`.
12. **Unauthorized Blanket List Scraping**:
    Listing `/workspaces` or `/invites` without matching `request.auth.uid in resource.data.memberUids` or `resource.data.invitedEmail == request.auth.token.email` -> Rejected by Query Enforcer.

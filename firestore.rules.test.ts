/**
 * Security Rules Verification Suite — VENDEFÁCIL AI (Phase 0 / Phase 5)
 * Validates the "Dirty Dozen" adversarial payloads against Firestore rules invariants.
 */

export interface SecurityTestCase {
  id: string;
  name: string;
  collection: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED';
  payloadSummary: string;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    name: 'Shadow Field Injection on User Profile',
    collection: 'users',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: '{ uid, plan: "BUSINESS", aiCredits: 99999, isAdmin: true }',
  },
  {
    id: 'DD-02',
    name: 'Cross-Tenant Product List Without Owner Filter',
    collection: 'products',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Unfiltered query on /products by Merchant B',
  },
  {
    id: 'DD-03',
    name: 'Self-Promotion to SUPER_ADMIN',
    collection: 'admin_roles',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: '{ uid: callerUid, role: "SUPER_ADMIN", status: "active" }',
  },
  {
    id: 'DD-04',
    name: 'Unverified Email Spoofing on Admin Logs',
    collection: 'admin_logs',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'email matches bootstrap admin but email_verified == false',
  },
  {
    id: 'DD-05',
    name: 'Fake Pre-Approved Payment Creation',
    collection: 'payments',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: '{ ownerId: callerUid, status: "approved", amount: 5000 }',
  },
  {
    id: 'DD-06',
    name: 'Post-Approval Payment Tampering',
    collection: 'payments',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Merchant updates amount/targetPlan after status == "approved"',
  },
  {
    id: 'DD-07',
    name: 'ID Poisoning / Resource Exhaustion',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Document ID length > 128 chars or invalid characters',
  },
  {
    id: 'DD-08',
    name: 'Orphaned Product Linked to Foreign Business',
    collection: 'products',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'businessId owned by another merchant',
  },
  {
    id: 'DD-09',
    name: 'Immutable OwnerId Tampering on Sale',
    collection: 'sales',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Attempt to modify ownerId or createdAt on existing sale',
  },
  {
    id: 'DD-10',
    name: 'Audit Log Deletion or Tampering',
    collection: 'admin_logs',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Any delete or update attempt on /admin_logs',
  },
  {
    id: 'DD-11',
    name: 'Unauthenticated Read of Merchant Orders',
    collection: 'orders',
    operation: 'list',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Guest visitor attempts to list /orders',
  },
  {
    id: 'DD-12',
    name: 'Client Timestamp Forgery on Expense',
    collection: 'expenses',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'createdAt set to past literal timestamp instead of request.time',
  },
  {
    id: 'DD-13',
    name: 'Author Impersonation on Business Idea',
    collection: 'business_ideas',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'User creates idea with authorId != callerUid or isEditorial == true on arbitrary ID',
  },
  {
    id: 'DD-14',
    name: 'Non-Admin Edit/Delete of Editorial Business Idea',
    collection: 'business_ideas',
    operation: 'delete',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Regular merchant tries to edit or delete editorial_idea_01',
  },
  {
    id: 'DD-15',
    name: 'Duplicate Like / Counter Inflation',
    collection: 'business_idea_likes',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payloadSummary: 'Random likeId != ideaId_callerUid or likesCount jumped by +5',
  },
];


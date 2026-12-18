// Security Rule Verification Spec for Exposé+ (Dirty Dozen Assertions)
export const DIRTY_DOZEN_CASES = [
  { name: 'Admin Role Escalation on Signup', path: '/users/u1', op: 'create', expected: 'PERMISSION_DENIED' },
  { name: 'Unverified Admin Email Spoof', path: '/activationCodes', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Self-Subscription Forgery', path: '/users/u1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Shadow Field Injection', path: '/users/u1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-User PII Read', path: '/users/u1', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Voucher Scraping List', path: '/activationCodes', op: 'list', expected: 'PERMISSION_DENIED' },
  { name: 'Reuse Already-Used Voucher', path: '/activationCodes/EXPO-USED-2026', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Free Credit Forgery', path: '/users/u1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Cross-Student Expose Read', path: '/exposes/e1', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Student Self-Moderation Approval', path: '/exposes/e1', op: 'update', expected: 'PERMISSION_DENIED' },
  { name: 'Admin Secrets Exfiltration', path: '/adminSecrets/providers', op: 'get', expected: 'PERMISSION_DENIED' },
  { name: 'Oversized Poisoned Document ID', path: '/exposes/' + 'a'.repeat(300), op: 'create', expected: 'PERMISSION_DENIED' },
] as const;

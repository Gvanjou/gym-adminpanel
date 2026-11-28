import type { CustomerProPeriod } from './api/types';

export interface DeleteRisk {
  /** The end of the Pro they paid for (website or App Store), still to come; deleting refunds none of it. */
  paidUntil: string | null;
  /** An App Store subscription renews: Apple keeps charging, and deleting here can't stop it. */
  appleRenews: boolean;
}

/** What deleting a customer costs them, from their Pro periods. Pro we gave (by hand or by code) is not money. */
export function deleteRisk(pro: CustomerProPeriod[], now: number): DeleteRisk {
  const live = pro.filter((p) => !p.revokedAt && Date.parse(p.endsAt) > now);
  const paid = live.filter((p) => p.source === 'web' || p.source === 'apple').map((p) => p.endsAt);
  return {
    paidUntil: paid.length ? paid.reduce((a, b) => (Date.parse(b) > Date.parse(a) ? b : a)) : null,
    appleRenews: live.some((p) => p.source === 'apple' && p.willRenew),
  };
}

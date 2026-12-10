import { redirect } from 'next/navigation';

/** Promo codes became Campaigns (plan/71); the old codes live there under "Before campaigns". */
export default function Promos() {
  redirect('/campaigns');
}

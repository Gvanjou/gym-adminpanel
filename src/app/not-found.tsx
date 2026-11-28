import Link from 'next/link';

import { getI18n } from '@/server/lang';

export default async function NotFound() {
  const { d } = await getI18n();
  return (
    <main className="mx-auto grid min-h-dvh w-full max-w-md content-center gap-4 px-4">
      <h1 className="text-2xl font-medium">{d.error.notFoundTitle}</h1>
      <Link href="/" className="text-iris underline underline-offset-2">
        {d.error.toDashboard}
      </Link>
    </main>
  );
}

import { Dumbbell } from 'lucide-react';

/**
 * A row's picture: its gallery's cover (a video's poster frame or the first photo), whole and never
 * cropped, or a plain plate when it has none. A plain img: the media bucket's address is a server
 * setting that may change (a CDN), so next/image's list of allowed hosts would break the lists.
 */
export function Cover({ base, path }: { base: string; path: string | null }) {
  return path ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`${base}/${path}`} alt="" width={48} height={48} loading="lazy" decoding="async" className="size-12 shrink-0 rounded-lg bg-elevated object-contain outline outline-1 -outline-offset-1 outline-white/10" />
  ) : (
    <span aria-hidden="true" className="inline-flex size-12 shrink-0 items-center justify-center rounded-lg bg-elevated text-faint">
      <Dumbbell size={18} />
    </span>
  );
}

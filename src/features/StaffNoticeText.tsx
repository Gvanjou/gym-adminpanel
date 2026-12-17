import type { StaffNotice } from './staffNotice';

/** The staff privacy notice as a page's text: its title, then each part; a list item leads with its label in bold. */
export function StaffNoticeText({ notice }: { notice: StaffNotice }) {
  return (
    <article className="grid gap-5 text-[15px] leading-relaxed">
      <h1 className="text-2xl font-bold">{notice.title}</h1>
      {notice.blocks.map((b, i) =>
        'ul' in b ? (
          <section key={i} className="grid gap-2">
            <h2 className="font-semibold">{b.h}</h2>
            <ul className="grid list-disc gap-2 pl-5 text-muted marker:text-faint">
              {b.ul.map((item, j) => (
                <li key={j}>
                  {item.b ? <strong className="font-semibold text-text">{item.b}</strong> : null} {item.t}
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <p key={i} className="text-muted">
            {b.h ? <strong className="font-semibold text-text">{b.h}.</strong> : null} {b.p}
          </p>
        ),
      )}
    </article>
  );
}

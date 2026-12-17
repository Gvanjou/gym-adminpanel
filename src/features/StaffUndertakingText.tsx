import { boldParts, type StaffUndertaking } from './staffUndertaking';

/** Part A as a page's text: the title, the member's own opening line, then the eight numbered points. */
export function StaffUndertakingText({ undertaking }: { undertaking: StaffUndertaking }) {
  return (
    <article className="grid gap-5 text-[15px] leading-relaxed">
      <h1 className="text-2xl font-bold">{undertaking.title}</h1>
      <p className="text-muted">{undertaking.intro}</p>
      <ol className="grid list-decimal gap-3 pl-5 text-muted marker:text-faint">
        {undertaking.points.map((point, i) => (
          <li key={i}>
            {boldParts(point).map((part, j) =>
              j % 2 ? (
                <strong key={j} className="font-semibold text-text">
                  {part}
                </strong>
              ) : (
                part
              ),
            )}
          </li>
        ))}
      </ol>
    </article>
  );
}

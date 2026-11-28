import { PageHeader } from './layout';
import { Notice } from './ui';

/**
 * A screen the member's role doesn't open (they typed its address): said plainly, nothing shown.
 * Inside a page whose header is already drawn it is the notice alone; `title` draws the header too.
 */
export function NoAccess({ title, text }: { title?: string; text: string }) {
  return (
    <>
      {title ? <PageHeader title={title} /> : null}
      <Notice>{text}</Notice>
    </>
  );
}

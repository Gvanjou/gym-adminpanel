import { describe, expect, it } from 'vitest';

import { staffNotice, type NoticeBlock } from './staffNotice';

const text = (blocks: NoticeBlock[]) => blocks.map((b) => ('ul' in b ? b.ul.map((i) => `${i.b} ${i.t}`).join('\n') : b.p)).join('\n');
const shape = (blocks: NoticeBlock[]) => blocks.map((b) => ('ul' in b ? b.ul.length : 'p'));

// Legal 147: what the staff record and the access log hold, and what happens after someone leaves (20270120, 20270122).
describe('the staff notice names every staff field and logged event (Legal 147)', () => {
  const en = text(staffNotice('en').blocks);

  it('SN1: the authenticator window and when someone was switched off', () => {
    expect(en).toContain('until when you can set up your authenticator (24 hours after the invitation ends or after a reset)');
    expect(en).toContain('when you were switched off');
  });

  it('SN2: what happens after someone leaves', () => {
    expect(en).toContain('After you leave: your name, email and authenticator are removed 3 years after you were switched off, and your entries in the access log then show only a staff number.');
    // 20270122 keeps it when the same email also holds a customer account (Legal 147 re-check).
    expect(en).toContain('Your sign-in user is deleted when you are switched off, unless you also use it for your own GymUp account.');
  });

  it('SN3: reading the notice and accepting the undertaking are logged', () => {
    expect(en).toContain('and when you read this notice and accept the undertaking.');
  });

  it('the ka has the same blocks and list items as the en', () => {
    expect(shape(staffNotice('ka').blocks)).toEqual(shape(staffNotice('en').blocks));
  });
});

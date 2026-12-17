import { describe, expect, it } from 'vitest';

import * as api from '@/lib/api/types';

import { STAFF_NOTICE_VERSION } from './staffNotice';
import { STAFF_UNDERTAKING_VERSION } from './staffUndertaking';

// Member data waits until staff confirmed the api's version. A panel showing an older text records that one, and staff
// are asked again and again; a newer one lets them through on a text the api doesn't know. types.ts is the api's own file,
// word for word (lib/api/types.test.ts).
describe('the staff texts and the api agree on their versions', () => {
  it('the privacy notice', () => {
    expect(STAFF_NOTICE_VERSION).toBe(api.STAFF_NOTICE_VERSION);
  });

  it('the confidentiality undertaking', () => {
    expect(STAFF_UNDERTAKING_VERSION).toBe(api.STAFF_UNDERTAKING_VERSION);
  });
});

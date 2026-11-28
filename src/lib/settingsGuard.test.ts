import { describe, expect, it } from 'vitest';

import { isWeightySwitch, questionFor } from './settingsGuard';

describe('questionFor', () => {
  it('asks before a weighty switch flips either way, and before it goes back to the server', () => {
    expect(questionFor('WEB_PAYMENTS_ENABLED', 'true')).toBe('on');
    expect(questionFor('PAYWALL_ENABLED', 'false')).toBe('off');
    expect(questionFor('COACH_ENABLED', null)).toBe('resetSwitch');
  });

  it('asks before sample clips turn on, not when they turn off', () => {
    expect(isWeightySwitch('ALLOW_DEV_MEDIA')).toBe(true);
    expect(questionFor('ALLOW_DEV_MEDIA', 'true')).toBe('devOn');
    expect(questionFor('ALLOW_DEV_MEDIA', 'false')).toBeNull();
    expect(questionFor('ALLOW_DEV_MEDIA', null)).toBe('resetSwitch');
  });

  it('asks before the oldest app version or the terms version saves or resets', () => {
    expect(questionFor('MIN_APP_VERSION_IOS', '1.2.0')).toBe('minVersion');
    expect(questionFor('MIN_APP_VERSION_ANDROID', '1.2.0')).toBe('minVersion');
    expect(questionFor('TERMS_VERSION', '2026-12')).toBe('terms');
    expect(questionFor('MIN_APP_VERSION_IOS', null)).toBe('resetValue');
  });

  it('saves everything else at once', () => {
    expect(questionFor('PUSH_ENABLED', 'false')).toBeNull();
    expect(questionFor('PUSH_ENABLED', null)).toBeNull();
    expect(questionFor('LATEST_APP_VERSION_IOS', '9.9.9')).toBeNull();
    expect(questionFor('TRIAL_DAYS', '14')).toBeNull();
  });
});

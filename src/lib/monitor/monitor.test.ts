import { afterEach, describe, expect, it, vi } from 'vitest';

import { captureError, setMonitorSink } from './monitor';

afterEach(() => setMonitorSink(null));

describe("the panel's error seam", () => {
  it('sends nothing while there is no error service', () => {
    expect(() => captureError(new Error('boom'), { place: '/customers/[id]', side: 'server' })).not.toThrow();
  });

  it('hands the error service a scrubbed event, tagged payment on the payments pages', () => {
    const sink = vi.fn();
    setMonitorSink(sink);
    captureError(new Error('Refund failed for nika@example.ge'), { place: '/payments/8f2c1d9e?q=nika', side: 'server' });
    const event = sink.mock.calls[0]![0];
    expect(JSON.stringify(event)).not.toMatch(/nika|8f2c/);
    expect(event.tags).toEqual({ place: '/payments/:id', source: 'admin', area: 'payment' });
    expect(event.platform).toBe('node');
  });
});

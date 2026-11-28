import { useEffect } from 'react';
import { toast } from 'sonner';

import type { FormState } from '@/lib/form';

/**
 * Confirms a finished action in a toast. With `errors`, a refused one too: for controls (a table row,
 * a single button) that have no room for a notice beside them.
 */
export function useResultToast(state: FormState, errors = true): void {
  useEffect(() => {
    if (state.status === 'ok' && state.message) toast.success(state.message);
    if (errors && state.status === 'error' && state.message) toast.error(state.message);
  }, [state, errors]);
}

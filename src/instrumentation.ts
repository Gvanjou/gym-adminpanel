import { captureError } from '@/lib/monitor/monitor';

/**
 * Next's hook for an error in a page, a route, a Server Action or the proxy, on the server (plan/55). It goes through
 * the error seam with the route's pattern as its place. The request (its path with the query, its headers and
 * cookies) is never read, nor the error's digest: a request id is an identifier (Legal 39 §1.3.3).
 */
export function onRequestError(error: unknown, _request: unknown, context: Readonly<{ routePath: string }>) {
  captureError(error, { place: context.routePath, side: 'server' });
}

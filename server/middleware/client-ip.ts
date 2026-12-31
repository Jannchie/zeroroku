import { resolveClientIp } from '~~/server/utils/client-ip'

// The app runs behind a reverse proxy, so the socket address is always the
// proxy itself and every client would look identical. Resolve the visitor's
// address once per request: `getRequestIP` prefers `context.clientAddress`, so
// every later call site gets it without opting in.
//
// Nitro's `request` hook runs before this middleware, so consumers on that hook
// (see `server/plugins/request-audit.ts`) still have to resolve it themselves.
export default defineEventHandler((event) => {
  const clientAddress = resolveClientIp(event)
  if (clientAddress) {
    event.context.clientAddress = clientAddress
  }
})

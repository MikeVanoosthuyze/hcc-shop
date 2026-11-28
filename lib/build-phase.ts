// True while `next build` runs. Secrets (database, Stripe, ...) are runtime
// configuration: a container image is built without them and receives them
// when it starts. Modules that validate env vars at import time skip that
// check during the build and enforce it at runtime instead.
export const isBuildPhase = process.env.NEXT_PHASE === 'phase-production-build'

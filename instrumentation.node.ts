// Validates the environment at startup. On failure the process exits, so the
// container host sees a failed start (Azure keeps serving the previous
// revision) instead of a server that answers every request with an error.
try {
  await import('./lib/env')
} catch (err) {
  console.error(`Startup aborted: ${err instanceof Error ? err.message : String(err)}`)
  process.exit(1)
}

export {} // module (needed for top-level await)

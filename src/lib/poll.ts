/** Ignore stale poll responses when a newer fetch has started. */
export function createLatestPollGuard() {
  let latest = 0;
  return {
    mark(): number {
      latest += 1;
      return latest;
    },
    isLatest(id: number): boolean {
      return id === latest;
    },
  };
}

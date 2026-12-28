/**
 * Runs `round` again and again with a pause in between, so two rounds never
 * overlap. It ends after the current round once `signal` is aborted.
 */
export async function runPolling(
  round: () => Promise<void>,
  pauseMs: number,
  signal: AbortSignal,
): Promise<void> {
  do {
    await round();
  } while (await pause(pauseMs, signal));
}

/** False when the loop should stop instead of polling again. */
function pause(milliseconds: number, signal: AbortSignal): Promise<boolean> {
  return new Promise((resolve) => {
    if (signal.aborted) {
      resolve(false);
      return;
    }
    const finish = (isDue: boolean) => {
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      resolve(isDue);
    };
    const cancel = () => {
      finish(false);
    };
    const timer = setTimeout(() => {
      finish(true);
    }, milliseconds);
    signal.addEventListener('abort', cancel);
  });
}

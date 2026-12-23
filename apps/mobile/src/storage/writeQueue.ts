// Ordem global: a sessão ativa só é limpa depois de salvar o histórico e o bloco.
export function createWriteQueue(onError: () => void) {
  const jobs: (() => Promise<void>)[] = [];
  let running: Promise<void> | undefined;
  let failed = false;
  let stopped = false;

  function flush(): Promise<void> {
    if (running) return running;
    running = Promise.resolve().then(async () => {
      while (jobs.length && !stopped && !failed) {
        try {
          await jobs[0]!();
          jobs.shift();
        } catch {
          failed = true;
          onError();
        }
      }
    }).finally(() => {
      running = undefined;
      if (jobs.length && !failed && !stopped) void flush();
    });
    return running;
  }

  return {
    enqueue(job: () => Promise<void>) {
      if (stopped) return;
      jobs.push(job);
      void flush();
    },
    async retry() {
      await running;
      failed = false;
      await flush();
    },
    async stop() {
      stopped = true;
      await running;
      jobs.length = 0;
    },
    flush,
  };
}

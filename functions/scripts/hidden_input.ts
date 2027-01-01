import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';

/** One line from the terminal without echo; empty when it was closed. */
export async function readHiddenLine(prompt: string): Promise<string> {
  process.stderr.write(prompt);
  const silent = new Writable({
    write: (_chunk, _encoding, done) => {
      done();
    },
  });
  const terminal = createInterface({ input: process.stdin, output: silent, terminal: true });
  try {
    return await new Promise<string>((resolve) => {
      terminal.once('line', resolve);
      terminal.once('close', () => {
        resolve('');
      });
    });
  } finally {
    terminal.close();
    process.stderr.write('\n');
  }
}

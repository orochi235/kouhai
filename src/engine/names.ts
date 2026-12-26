// How kouhai's own tools and output read in a transcript, for the code that writes them and the
// code that finds them again. `dixeram` is the old name, still in older transcripts.

/** Whether a server, or text kouhai put in context, carries kouhai's name. */
export const namesKouhai = (s: string) => /kouhai|dixeram/.test(s);

/** One of kouhai's tools by its own name, whatever prefix the harness gave it; else null. */
export const ownTool = (name = ''): string | null =>
  /(?:kouhai|dixeram).*__(.*)$/.exec(name)?.[1] ?? null;

/** The line a `take` result opens with; a line for each item it filed follows. */
export const FILED = 'Filed in the kouhai ledger:';

export const isFiled = (result: string) => /^Filed in the (?:kouhai|dixeram) ledger:/.test(result);

/** How the prompt hook tells the agent its turn id. */
export const turnLabel = (id: string) => `kouhai, turn "${id}"`;

export const turnIn = (context: string): string | null =>
  /kouhai, turn "(turn-[0-9a-f]+)"/.exec(context)?.[1] ?? null;

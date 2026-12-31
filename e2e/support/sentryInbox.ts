import { inflateSync } from 'node:zlib';

interface StackFrame {
  filename?: string;
}

export interface SentryEvent {
  message?: string;
  level: string;
  environment: string;
  release: string;
  user?: object;
  fingerprint?: string[];
  tags?: Record<string, string>;
  contexts: Record<string, Record<string, unknown>>;
  exception?: { values: Array<{ value: string; stacktrace?: { frames: StackFrame[] } }> };
}

export interface NetworkRequest {
  description: string;
  data: { method: string; statusCode: number; response?: { body?: unknown } };
}

/** The type of each item is listed at https://develop.sentry.dev/sdk/foundations/envelopes/envelope-items/ */
interface Item {
  type: string;
  payload: Buffer;
}

interface ItemHeaders {
  type: string;
  length?: number;
}

interface Span {
  attributes: Record<string, { value: string }>;
}

interface DiscardedEvents {
  reason: string;
  category: string;
  quantity: number;
}

interface ReplayRecord {
  data?: { payload?: NetworkRequest & { op: string } };
}

const newline = 0x0a;

/** An envelope is a line with its headers, then a line with the headers of each item and its payload. */
const parseEnvelope = (envelope: Buffer): Item[] => {
  const items: Item[] = [];
  let position = envelope.indexOf(newline) + 1;
  while (position > 0 && position < envelope.length) {
    const start = envelope.indexOf(newline, position) + 1;
    const headers = envelope.toString('utf8', position, start);
    const { type, length } = JSON.parse(headers) as ItemHeaders;
    const nextLine = envelope.indexOf(newline, start);
    const end = length === undefined ? (nextLine < 0 ? envelope.length : nextLine) : start + length;
    items.push({ type, payload: envelope.subarray(start, end) });
    position = end + 1;
  }
  return items;
};

/** Stands in for Sentry, and keeps what the site sends to it. */
export class SentryInbox {
  private readonly items: Item[] = [];

  receive(envelope: Buffer) {
    this.items.push(...parseEnvelope(envelope));
  }

  /** The SDK starts a session as soon as it has loaded. */
  get isConnected() {
    return this.ofType('session').length > 0;
  }

  get events(): SentryEvent[] {
    return this.ofType('event').map(({ payload }) => JSON.parse(payload.toString()) as SentryEvent);
  }

  get errorMessages() {
    return this.events.flatMap(
      ({ exception }) => exception?.values.map(({ value }) => value) ?? [],
    );
  }

  /** What each span measured, such as `pageload` or `http.client`. */
  get spanOperations(): string[] {
    return this.ofType('span')
      .flatMap(({ payload }) => (JSON.parse(payload.toString()) as { items: Span[] }).items)
      .map(({ attributes }) => attributes['sentry.op'].value);
  }

  /** How many spans the SDK says it did not send, because the visit was not chosen for tracing. */
  get unsampledSpans(): number {
    return this.ofType('client_report')
      .flatMap(
        ({ payload }) =>
          (JSON.parse(payload.toString()) as { discarded_events: DiscardedEvents[] })
            .discarded_events,
      )
      .filter(({ reason, category }) => reason === 'sample_rate' && category === 'span')
      .reduce((total, { quantity }) => total + quantity, 0);
  }

  /** The recorded replay as JSON text: what was on the page, and what happened. */
  get replay(): string {
    return this.ofType('replay_recording')
      .map(({ payload }) => {
        const recording = payload.subarray(payload.indexOf(newline) + 1);
        const isCompressed = recording[0] === 0x78;
        return (isCompressed ? inflateSync(recording) : recording).toString();
      })
      .join('\n');
  }

  /** Why each replay was sent: `buffer` for an error, and `session` for a visit chosen at random. */
  get replayTypes(): string[] {
    return this.ofType('replay_event').map(
      ({ payload }) => (JSON.parse(payload.toString()) as { replay_type: string }).replay_type,
    );
  }

  get replayRequests(): NetworkRequest[] {
    return this.replay
      .split('\n')
      .filter(Boolean)
      .flatMap((segment) => JSON.parse(segment) as ReplayRecord[])
      .flatMap(({ data }) => (data?.payload?.op === 'resource.fetch' ? [data.payload] : []));
  }

  private ofType(type: string) {
    return this.items.filter((item) => item.type === type);
  }
}

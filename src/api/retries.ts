import { queryOptions, skipToken, useQuery } from '@tanstack/react-query';
import {
  type BookstoreResult,
  createSearch,
  type SearchRecord,
  searchRecordQuery,
} from '@/api/searches';
import { queryClient } from '@/lib/queryClient';

/*
 * Searching the failed bookstores of a record again (#199, ADR 0014). The API cannot add to a
 * record, so a retry is a search of its own, and the page puts its answers in the place of the
 * failures. The record and its address stay as they are: a shared link, a reload and going back to
 * the page show the record as it was. So the answers are only in the query cache, for the record on
 * the page, until the visitor leaves it.
 */

interface Retries {
  searchId?: string;
  /** The attempt that each bookstore waits for. An answer of any other attempt is late. */
  waiting: Partial<Record<string, number>>;
  /** What the bookstores answered since, by id, so that an answer replaces the one before it. */
  answers: Partial<Record<string, BookstoreResult>>;
}

const noRetries: Retries = { waiting: {}, answers: {} };

/** Only written here. It is never fetched. */
const retriesQuery = queryOptions<Retries>({ queryKey: ['retries'], queryFn: skipToken });

const getRetries = (searchId: string): Retries => {
  const retries = queryClient.getQueryData(retriesQuery.queryKey);
  return retries?.searchId === searchId ? retries : { ...noRetries, searchId };
};

const setRetries = (retries: Retries) =>
  queryClient.setQueryData(retriesQuery.queryKey, retries);

/** A result as the page shows it: of the record, or of a retry, which can still be running. */
export interface ShownResult extends BookstoreResult {
  retry?: 'waiting' | 'answered';
}

const showResults = (results: BookstoreResult[], { waiting, answers }: Retries): ShownResult[] =>
  results.map((result) => {
    const { id } = result.bookstore;
    if (waiting[id]) return { ...result, retry: 'waiting' };
    const answer = answers[id];
    return answer ? { ...answer, retry: 'answered' } : result;
  });

/** The results of the record on the page, with the answers of its retries. */
export const useShownResults = (record: SearchRecord | undefined): ShownResult[] | undefined => {
  const { data: retries = noRetries } = useQuery(retriesQuery);
  if (!record || retries.searchId !== record.id) return record?.results;
  return showResults(record.results, retries);
};

/** Forgets the retries, and the answers that still come, unless they are of this record. */
export const keepRetriesOf = (searchId?: string) => {
  const retries = queryClient.getQueryData(retriesQuery.queryKey);
  if (retries?.searchId !== searchId) setRetries(noRetries);
};

let attempts = 0;

/**
 * Searches the failed bookstores of a record again, or only one of them. A bookstore that is
 * searched already is left out. Returns the ids of the bookstores that it searches.
 */
export const retryBookstores = (searchId: string, onlyId?: string): string[] => {
  const record = queryClient.getQueryData(searchRecordQuery(searchId).queryKey);
  if (!record) return [];
  const before = getRetries(searchId);
  const ids = showResults(record.results, before)
    .filter(({ isOkay, retry }) => !isOkay && retry !== 'waiting')
    .map(({ bookstore }) => bookstore.id)
    .filter((id) => !onlyId || id === onlyId);
  if (ids.length === 0) return ids;

  attempts += 1;
  const attempt = attempts;
  setRetries({
    ...before,
    waiting: { ...before.waiting, ...Object.fromEntries(ids.map((id) => [id, attempt])) },
  });

  const settle = (results: BookstoreResult[]) => {
    const { waiting, answers } = getRetries(searchId);
    const settled = ids.filter((id) => waiting[id] === attempt);
    if (settled.length === 0) return;
    // A bookstore without an answer stays failed. The API answers with other bookstores when none
    // of these can be searched any more, and their books are not part of this search.
    const received = results.filter(({ bookstore }) => settled.includes(bookstore.id));
    setRetries({
      searchId,
      waiting: { ...waiting, ...Object.fromEntries(settled.map((id) => [id, undefined])) },
      answers: {
        ...answers,
        ...Object.fromEntries(received.map((result) => [result.bookstore.id, result])),
      },
    });
  };
  // A query, so that a request that fails is sent again and reported like the one of a search.
  queryClient
    .fetchQuery({
      queryKey: ['retry', attempt],
      queryFn: () => createSearch({ keyword: record.keywords, bookstores: ids }),
      gcTime: 0,
      // As for a search: without a connection, the bookstores are failed again.
      networkMode: 'always',
    })
    .then(
      ({ results }) => settle(results),
      () => settle([]),
    );
  return ids;
};

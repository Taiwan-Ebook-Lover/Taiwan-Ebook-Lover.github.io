export interface Bookstore {
  id: string;
  displayName: string;
  website: string;
  isOnline: boolean;
  status: string;
}

export interface Book {
  id: string;
  title: string;
  link: string;
  price?: number;
  priceCurrency: string;
  thumbnail: string;
  about: string;
  authors: string[];
}

export interface SearchResponse {
  id: string;
  keywords: string;
  totalQuantity: number;
  results: Array<{ bookstore: Bookstore; isOkay: boolean; status: string; books: Book[] }>;
}

export interface ReceivedSearch {
  keyword: string;
  bookstoreIds: string[];
}

const bookstore = (id: string, displayName: string, isOnline = true): Bookstore => ({
  id,
  displayName,
  website: `https://${id}.example.com/`,
  isOnline,
  status: isOnline ? 'Active' : 'Inactive',
});

const book = (id: string, title: string, price: number): Book => ({
  id,
  title,
  price,
  priceCurrency: 'TWD',
  link: `https://books.example.com/${id}`,
  thumbnail: `https://books.example.com/${id}.jpg`,
  about: `${title}的簡介`,
  authors: ['測試作者'],
});

// The ids must be ones the site knows, because it keeps its own list of bookstore ids.
export const readmoo = bookstore('readmoo', 'Readmoo 讀墨');
export const kobo = bookstore('kobo', '樂天 kobo');
export const pubu = bookstore('pubu', 'Pubu 電子商城');
export const failing = bookstore('kindle', 'Amazon Kindle');
export const offline = bookstore('likerLand', 'Liker Land', false);

export const bookstores = [readmoo, kobo, pubu, failing, offline];

/** Bookstores that the site hides, although the backend still searches them. */
export const hidden = [
  bookstore('hyread', 'HyRead 電子書'),
  bookstore('booksCompany', '博客來'),
  bookstore('taaze', 'Taaze 讀冊生活'),
];

/** More bookstores than the site has now, and one with a long name. */
export const manyBookstores = [
  ...bookstores,
  bookstore('bookWalker', 'BOOK☆WALKER'),
  bookstore('playStore', 'Play 圖書'),
  bookstore('newStore', '名稱特別長的台灣線上電子書店與有聲書平台'),
  bookstore('secondStore', '第二家新書店'),
  bookstore('thirdStore', '讚賞公民出版電子書店'),
  bookstore('fourthStore', '第四家'),
  bookstore('lastStore', '最後一家書店'),
];

export const booksByStore: Record<string, Book[]> = {
  [readmoo.id]: [book('r1', '測試書甲', 300), book('r2', '測試書乙', 1200)],
  [kobo.id]: [book('k1', '測試書丙', 90), book('k2', '測試書丁', 450)],
  [pubu.id]: [book('p1', '測試書戊', 200)],
};

/** Stands in for the search backend, with the same endpoints and response shapes. */
export class MockApi {
  readonly receivedSearches: ReceivedSearch[] = [];
  bookstores = bookstores;
  isBookstoreListDown = false;
  isSearchDown = false;
  /** What bookstores answer from now on, by id, in place of what they answer by default. */
  readonly answers: Record<string, Book[] | 'failed'> = {};

  private readonly records = new Map<string, SearchResponse>();

  /** Stores a finished search, so that a test can open it by its id. */
  addRecord(keyword: string, bookstoreIds: string[] = []): SearchResponse {
    const online = this.bookstores.filter(({ isOnline }) => isOnline);
    const selected = online.filter(({ id }) => bookstoreIds.includes(id));
    // Like the real backend, a filter that matches no bookstore searches all of them.
    const results = (selected.length ? selected : online).map((store) => {
      const answer = this.answers[store.id];
      const isOkay = answer ? answer !== 'failed' : store !== failing && !hidden.includes(store);
      return {
        bookstore: store,
        isOkay,
        status: isOkay ? 'Crawler success.' : 'Crawler failed.',
        books: answer === 'failed' ? [] : (answer ?? booksByStore[store.id] ?? []),
      };
    });
    const record = {
      id: `e2eRecord${this.records.size + 1}`,
      keywords: keyword,
      totalQuantity: results.reduce((total, { books }) => total + books.length, 0),
      results,
    };
    this.records.set(record.id, record);
    return record;
  }

  respond(method: string, url: URL): { status: number; json: unknown } {
    if (url.pathname.endsWith('/v1/bookstores')) {
      return this.isBookstoreListDown
        ? { status: 500, json: {} }
        : { status: 200, json: this.bookstores };
    }
    if (method === 'GET') {
      // The real backend answers an unknown id with 200 and an empty object.
      const id = url.pathname.split('/').pop() ?? '';
      return { status: 200, json: this.records.get(id) ?? {} };
    }

    const search = {
      keyword: url.searchParams.get('q') ?? '',
      // The real backend reads only a repeated `bookstores` and ignores `bookstores[]`.
      bookstoreIds: url.searchParams.getAll('bookstores'),
    };
    this.receivedSearches.push(search);
    if (this.isSearchDown) return { status: 500, json: {} };
    return { status: 201, json: this.addRecord(search.keyword, search.bookstoreIds) };
  }
}

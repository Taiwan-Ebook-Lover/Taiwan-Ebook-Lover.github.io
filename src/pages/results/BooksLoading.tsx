// After "A Pen by Grélard Antoine on CodePen", https://codepen.io/ikoshowa/pen/qOMvpy

/** The height of each book, and the bands and circles on its cover. */
const books = [
  { height: 140, cover: 'M0 12.5H40M0 127.5H40' },
  { height: 120, cover: 'M0 12.5H40M0 25H40M0 95H40M0 107.5H40' },
  {
    height: 120,
    cover:
      'M16.5 21a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0M16.5 99a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0',
  },
  { height: 130, cover: 'M0 53.5H40M0 66H40' },
  { height: 100, cover: 'M0 12.5H40M0 25H40M0 75H40M0 87.5H40' },
  { height: 140, cover: 'M0 101.5H40M16.5 119a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0' },
];

const durationMs = 2500;

const BooksLoading = () => (
  <div role="status" className="m-auto w-[300px] pt-[160px] pb-[35px] text-primary">
    <span className="sr-only">搜尋中</span>
    <div aria-hidden="true" className="relative h-[5px] bg-primary">
      {books.map(({ height, cover }, index) => (
        <svg
          key={index}
          width={40}
          height={height}
          fill="none"
          stroke="currentColor"
          strokeWidth={5}
          className="absolute bottom-full left-0 origin-bottom-left animate-book-travel opacity-0"
          style={{ animationDelay: `${(index * durationMs) / books.length}ms` }}
        >
          <path d={`M2.5 2.5H37.5V${height - 2.5}H2.5Z${cover}`} />
        </svg>
      ))}
      <div className="absolute top-[10px] left-[5%] h-[5px] w-full animate-shelf-move bg-shelf-dots" />
      <div className="absolute top-[20px] left-[7.5%] h-[5px] w-full animate-shelf-move bg-shelf-dots" />
    </div>
  </div>
);

export default BooksLoading;

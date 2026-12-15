const logos = import.meta.glob<string>('@/assets/images/bookstore/*.png', {
  eager: true,
  import: 'default',
});

export const bookstoreLogo = (id: string): string | undefined =>
  logos[`/src/assets/images/bookstore/${id}.png`];

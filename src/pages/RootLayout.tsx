import { Outlet, useLocation } from '@tanstack/react-router';

const RootLayout = () => {
  const isResultsPage = useLocation({
    select: ({ pathname }) => /^\/searches(\/|$)/.test(pathname),
  });

  return (
    <>
      {/* React moves this tag into <head>. Only the home page is indexed (ADR 0009). */}
      {isResultsPage && <meta name="robots" content="noindex" />}
      <Outlet />
    </>
  );
};

export default RootLayout;

import { builtinRules } from 'eslint/use-at-your-own-risk';

// Why these rules exist, and how to add or relax one, is in docs/adr/0012-lint-guardrails.md.
// Every rule needs samples in guardrails.test.mjs.

const source = ['src/**/*.{ts,mts,tsx}'];
const tests = ['{e2e,quality}/**/*.{ts,mts,tsx}'];
const everything = ['**/*.{js,cjs,mjs,ts,mts,tsx}'];

// A selector must be on one line: ESLint accepts a line break in it, and then matches nothing.
const anyOf = (...selectors) => selectors.join(', ');

const propertyNamed = (names) =>
  anyOf(
    `MemberExpression[property.name=/^(${names})$/]`,
    `ObjectPattern > Property[key.name=/^(${names})$/]`,
  );

const reexportOf = (packageName, names) =>
  `ExportNamedDeclaration[source.value='${packageName}'] > ExportSpecifier[local.name=/^(${names})$/]`;

/** Any use of a name that a package exports: imported, exported again, `React.name`, or taken out of an object. */
const exportOf = (packageName, names) =>
  anyOf(
    `ImportDeclaration[source.value='${packageName}'] > ImportSpecifier[imported.name=/^(${names})$/]`,
    reexportOf(packageName, names),
    propertyNamed(names),
  );

/** Any way to load a module whose name matches: `import`, `import()`, and `export … from`. */
const moduleNamed = (pattern) =>
  `:matches(ImportDeclaration, ImportExpression, ExportNamedDeclaration, ExportAllDeclaration)[source.value=/${pattern}/]`;

/** Any text in the code that matches, also in JSX attributes and template strings. */
const text = (pattern) =>
  `:matches(Literal[value=/${pattern}/i], TemplateElement[value.raw=/${pattern}/i])`;

const retiredPackage = (names, message) => ({
  selector: moduleNamed(`^(${names})($|\\u002F)`),
  message,
});

const effects = 'useEffect|useLayoutEffect|useInsertionEffect';
const effectCall = `CallExpression:matches([callee.name=/^(${effects})$/], [callee.property.name=/^(${effects})$/])`;
/** A call without arguments, such as `run()`. */
const bareCall = "CallExpression[callee.type='Identifier'][arguments.length=0]";

// Not the fragment of `url(#shape)`.
const hexColor = '(?<!url\\()#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\\w-])';
// Tailwind writes a space as `_`, so `\b` would miss `shadow-[0_1px_2px_rgb(...)]`.
const colorFunction = '(?<![a-z])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\\(';
const colorNames =
  'black|white|gr[ae]y|silver|red|maroon|orange|yellow|gold|olive|lime|green|teal|cyan|aqua|blue|navy|indigo|purple|violet|magenta|fuchsia|pink|brown|beige';
/** Such as `bg-[red]`, `shadow-[0_0_4px_black]` or `[color:white]`. */
const tailwindColorName = `(-\\[|\\[[a-z-]+:)([^\\]]*[_:,(])?(${colorNames})([_,)][^\\]]*)?\\]`;

/**
 * Each entry becomes the rule `guardrails/<name>`. `ignores` lists the files that may do it.
 * @type {Record<string, { files: string[], ignores?: string[], restrictions: Array<{ selector: string, message: string }> }>}
 */
export const guardrails = {
  'no-effect': {
    files: source,
    ignores: ['src/hooks/**/*.{ts,tsx}'],
    restrictions: [
      {
        selector: exportOf('react', effects),
        message:
          'An effect hides what causes it and often runs too often or too late. Use an event handler, a value computed while rendering, a ref callback, `useSyncExternalStore`, a route loader, or a query. If it does synchronize with something outside of React, put it in a hook in src/hooks/ that is named after its purpose. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-generic-effect-hook': {
    files: ['src/hooks/**/*.{ts,tsx}'],
    restrictions: [
      {
        selector: anyOf(
          `${effectCall}:not([arguments.0.type=/^(ArrowFunctionExpression|FunctionExpression)$/])`,
          `${effectCall} > ArrowFunctionExpression.arguments > ${bareCall}.body`,
          `${effectCall} > .arguments > BlockStatement.body[body.length=1] > :matches(ExpressionStatement, ReturnStatement) > ${bareCall}`,
          reexportOf('react', effects),
        ),
        message:
          'A hook that runs any effect it is given would undo the rule against effects. Write what the effect does in the effect itself, and name the hook after what it synchronizes. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-double-assertion': {
    files: everything,
    restrictions: [
      {
        selector:
          ":matches(TSAsExpression, TSTypeAssertion)[expression.typeAnnotation.type='TSUnknownKeyword']",
        message:
          '`as unknown as` turns off the type check, so a wrong type is found only in the browser. Check the value with a type guard, or correct the type it comes from. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-web-storage': {
    files: source,
    ignores: ['src/lib/theme.ts', 'src/lib/applyTheme.mts'],
    restrictions: [
      {
        selector: anyOf(
          'Identifier[name=/^(localStorage|sessionStorage)$/]',
          'MemberExpression[property.value=/^(localStorage|sessionStorage)$/]',
        ),
        message:
          'Only the theme is kept in the browser. Keep the keyword, the bookstores and the order in the URL, and API data in the query cache. See docs/adr/0005-state-split-query-url-context.md.',
      },
    ],
  },
  'no-context': {
    files: source,
    ignores: ['src/lib/toast.ts'],
    restrictions: [
      {
        selector: exportOf('react', 'createContext'),
        message:
          'A context for the keyword, the bookstores or the order would be a second source next to the URL. Read them with the router, and API data with a query. For other UI state that distant components share, a context is fine: add its file to `ignores` of this rule. See docs/adr/0005-state-split-query-url-context.md.',
      },
    ],
  },
  'no-backend-request': {
    files: source,
    ignores: ['src/api/**/*.ts', 'src/lib/monitoring.ts', 'src/lib/sentry.ts'],
    restrictions: [
      {
        selector: anyOf(
          'CallExpression[callee.name=/^(fetch|recordedFetch)$/]',
          "CallExpression[callee.property.name='fetch']",
          "NewExpression[callee.name='XMLHttpRequest']",
          propertyNamed('VITE_API_BASE_URL'),
        ),
        message:
          'Only src/api/ talks to the backend, because the backend silently ignores parameters in another format and then searches every bookstore. Add a query to src/api/ and use it here. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-bracket-parameter': {
    files: ['src/api/**/*.ts'],
    restrictions: [
      {
        selector: text('bookstores(\\[|%5b)'),
        message:
          'The backend ignores `bookstores[]` and then searches every bookstore. Repeat `bookstores` for each id. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-retired-package': {
    files: everything,
    restrictions: [
      retiredPackage(
        'antd|styled-components|styled-system|polished|react-css-theme-switcher',
        'This package was removed. Use Radix UI for components and Tailwind classes for styles. See docs/adr/0004-tailwind-and-radix-ui-replace-antd-and-css-in-js.md.',
      ),
      retiredPackage(
        'recoil',
        'This package was removed. Keep API data in TanStack Query, and the keyword, the bookstores and the order in the URL. See docs/adr/0005-state-split-query-url-context.md.',
      ),
      retiredPackage(
        'react-query',
        'This is version 3 of the package. Import from `@tanstack/react-query`. See docs/adr/0005-state-split-query-url-context.md.',
      ),
      retiredPackage(
        'react-router|react-router-dom|history|query-string',
        'This package was replaced. Import from `@tanstack/react-router`, and read the URL with the schemas in src/lib/searchParams.ts. See docs/adr/0006-tanstack-router.md.',
      ),
      retiredPackage(
        'logrocket',
        'This package was replaced by Sentry. Report errors with src/lib/monitoring.ts. See docs/adr/0007-sentry-replaces-logrocket.md.',
      ),
      retiredPackage(
        'react-lazyload|smoothscroll-polyfill|react-gh-corner|lodash|lodash-es',
        'This package was removed. Use what the browser and JavaScript have: `loading="lazy"`, src/lib/scroll.ts, GitHubCorner.tsx, and array methods. See docs/adr/0011-dependency-cleanup-and-ga4.md.',
      ),
    ],
  },
  'no-icon-index': {
    files: source,
    restrictions: [
      {
        selector: moduleNamed('^@fortawesome\\u002F[a-z-]+-svg-icons($|\\u002Findex)'),
        message:
          'The index is one module, so the home page would load every icon that any page takes from it. Import each icon from its own file, such as `@fortawesome/free-solid-svg-icons/faShare`. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-hardcoded-color': {
    files: source,
    restrictions: [
      {
        // `href="#feed"` is a link, although `feed` could be a color.
        selector: `${text(`(${hexColor}|${colorFunction}|${tailwindColorName})`)}:not(JSXAttribute[name.name='href'] > Literal)`,
        message:
          'A fixed color does not follow the dark theme. Use a semantic class such as `bg-surface` or `text-primary`, and add a missing color to src/index.css for both themes. See docs/adr/0004-tailwind-and-radix-ui-replace-antd-and-css-in-js.md.',
      },
    ],
  },
  'no-focused-test': {
    files: tests,
    restrictions: [
      {
        selector: "CallExpression[callee.property.name='only']",
        message:
          '`.only` turns off every other test. Remove it, and use `pnpm e2e --grep` to run one test. See docs/adr/0008-playwright-e2e-only.md.',
      },
    ],
  },
  'no-unexplained-skip': {
    files: tests,
    restrictions: [
      {
        selector: anyOf(
          'CallExpression[callee.property.name=/^(skip|fixme)$/]:not([arguments.length=2][arguments.0.type!=/Literal$/][arguments.0.body.type!=/Literal$/][arguments.1.type=/Literal$/][arguments.1.value!=/^\\s*$/])',
          'CallExpression[callee.property.name=/^(skip|fixme)$/][arguments.1.quasis.length=1][arguments.1.quasis.0.value.raw=/^\\s*$/]',
        ),
        message:
          'These tests decide whether a change is accepted, so none may be turned off without notice. Fix or delete the test, or write `test.skip(condition, reason)`. See docs/adr/0008-playwright-e2e-only.md.',
      },
    ],
  },
  'no-fixed-wait': {
    files: tests,
    restrictions: [
      {
        selector: "CallExpression[callee.property.name='waitForTimeout']",
        message:
          'A fixed wait is too short on a busy machine and too long on every other one. Wait for what the visitor sees with `expect(...)` or `expect.poll(...)`, or move the time with `page.clock`. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
};

// ESLint does not merge the options of a rule. If two entries below both configured
// `no-restricted-syntax` for a file, the last one would silently turn off the other. So each
// entry is the same core rule under its own name.
const plugin = {
  rules: Object.fromEntries(
    Object.keys(guardrails).map((name) => [name, builtinRules.get('no-restricted-syntax')]),
  ),
};

export const guardrailConfigs = [
  { name: 'guardrails', plugins: { guardrails: plugin } },
  ...Object.entries(guardrails).map(([name, { files, ignores = [], restrictions }]) => ({
    name: `guardrails/${name}`,
    files,
    ignores,
    rules: { [`guardrails/${name}`]: ['error', ...restrictions] },
  })),
];

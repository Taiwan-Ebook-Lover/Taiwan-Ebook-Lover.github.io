import { readFileSync } from 'node:fs';
import { builtinRules } from 'eslint/use-at-your-own-risk';
import { cssColorNames } from './cssColorNames.mjs';
import { findDeadNames, themeParts } from './deadClasses.mjs';
import { noGenericEffectHook } from './noGenericEffectHook.mjs';

// Why these rules exist, and how to add or relax one, is in docs/adr/0012-lint-guardrails.md.
// Every rule needs samples in guardrails.test.mjs.

const source = ['src/**/*.{js,mjs,ts,mts,tsx}'];
const tests = ['{e2e,quality}/**/*.{js,mjs,ts,mts,tsx}'];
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

// A mask uses only how transparent a color is, so `mask-[linear-gradient(#000,transparent)]` is
// not a color on the page.
const notInMask = '(?<!mask\\S*)';
// Not the fragment of `url(#shape)`.
const hexColor = `${notInMask}(?<!url\\()#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})(?![\\w-])`;
// Tailwind writes a space as `_`, so `\b` would miss `shadow-[0_1px_2px_rgb(...)]`.
const colorFunction = `${notInMask}(?<![a-z])(rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\\(`;
const colorNames = cssColorNames.join('|');
/** Such as `bg-[red]`, `shadow-[0_0_4px_black]` or `[color:white]`, but not `data-[red]:flex`. */
const tailwindColorName = `(-\\[|\\[(--[\\w-]+|fill|stroke|[a-z-]*(color|background|border|outline|shadow)[a-z-]*):)([^\\]\\s]*[_:,(])?${notInMask}(${colorNames})([_,)][^\\]\\s]*)?\\](?!:)`;

/** Where a color name is a color. Anywhere else, `red` can be an ordinary word. */
const colorProperty =
  '^(color|fill|stroke|background|backgroundImage|border\\w*|outline|boxShadow|textShadow|textDecoration|columnRule|filter|[\\w-]+color)$';
const colorNameIn = (place) =>
  `${place} ${text(`(?<![\\w.#\\u002F-])(${colorNames})(?![\\w.\\u002F-])`)}`;
const styleProperty = `:matches(Property[key.name=/${colorProperty}/i], Property[key.value=/${colorProperty}/i])`;

const deadNames = await findDeadNames(
  readFileSync(new URL('../src/index.css', import.meta.url), 'utf8'),
);

/** Where a word such as `shadow` is a class, and not ordinary text. */
const classPlaces = [
  'JSXAttribute[name.name=/class(Name)?$/i]',
  'VariableDeclarator[id.name=/class(Name|es)?$/i]',
];

/** Reports the classes of one part of the theme that have no effect, if there are any. */
const deadClasses = (part, message) => {
  const classOf = (end) =>
    text(`(^|[\\s:!])-?(${themeParts[part].utilities})${end}(\\u002F[^\\s]+)?!?(?=\\s|$)`);
  const names = deadNames[part].filter(Boolean);
  const selectors = [
    ...(names.length ? [classOf(`-(${names.join('|')})`)] : []),
    ...(deadNames[part].includes('') ? classPlaces.map((place) => `${place} ${classOf('')}`) : []),
  ];
  return selectors.length ? [{ selector: anyOf(...selectors), message }] : [];
};

/**
 * Each entry becomes the rule `guardrails/<name>`. `ignores` lists the files that may do it. An
 * entry has `restrictions`, or a `rule` of its own for what a selector cannot express.
 * @type {Record<string, { files: string[], ignores?: string[], restrictions?: Array<{ selector: string, message: string }>, rule?: import('eslint').Rule.RuleModule }>}
 */
export const guardrails = {
  'no-effect': {
    files: source,
    ignores: ['src/hooks/**/*.{js,mjs,ts,tsx}'],
    restrictions: [
      {
        selector: exportOf('react', effects),
        message:
          'An effect hides what causes it and often runs too often or too late. Use an event handler, a value computed while rendering, a ref callback, `useSyncExternalStore`, a route loader, or a query. If it does synchronize with something outside of React, put it in a hook in src/hooks/ that is named after its purpose. See docs/adr/0012-lint-guardrails.md.',
      },
    ],
  },
  'no-generic-effect-hook': {
    files: ['src/hooks/**/*.{js,mjs,ts,tsx}'],
    rule: noGenericEffectHook,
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
    ignores: ['src/api/**/*.{js,mjs,ts}', 'src/lib/monitoring.ts', 'src/lib/sentry.ts'],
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
    files: ['src/api/**/*.{js,mjs,ts}'],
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
        selector: anyOf(
          `${text(`(${hexColor}|${colorFunction}|${tailwindColorName})`)}:not(JSXAttribute[name.name='href'] > Literal):not(Property[key.name=/mask/i] *)`,
          colorNameIn('JSXAttribute[name.name=/^(fill|stroke|color|[a-z]+Color)$/]'),
          colorNameIn(`JSXAttribute[name.name='style'] ${styleProperty}`),
          colorNameIn(`VariableDeclarator[id.name=/styles?$/i] ${styleProperty}`),
          colorNameIn(
            `VariableDeclarator:matches([id.typeAnnotation.typeAnnotation.typeName.name='CSSProperties'], [id.typeAnnotation.typeAnnotation.typeName.right.name='CSSProperties']) ${styleProperty}`,
          ),
          // These names mean a style in any object.
          colorNameIn('Property[key.name=/([a-z]Color|^boxShadow|^textShadow)$/]'),
          colorNameIn(
            `AssignmentExpression[left.object.property.name='style'][left.property.name=/${colorProperty}/i]`,
          ),
        ),
        message:
          'A fixed color does not follow the dark theme. Use a semantic class such as `bg-surface` or `text-primary`, and add a missing color to src/index.css for both themes. See docs/adr/0004-tailwind-and-radix-ui-replace-antd-and-css-in-js.md.',
      },
    ],
  },
  'no-dead-class': {
    files: source,
    restrictions: [
      ...deadClasses(
        'color',
        'This class does nothing, because src/index.css removes the default colors of Tailwind. Use a semantic class such as `bg-surface` or `text-text-muted`. The colors are listed in src/index.css. See docs/adr/0004-tailwind-and-radix-ui-replace-antd-and-css-in-js.md.',
      ),
      ...deadClasses(
        'radius',
        'This class does nothing, because src/index.css removes the default radii of Tailwind. Use a `--radius-*` from src/index.css, `rounded-full`, or an exact value such as `rounded-[8px]`. A new `--radius-*` in src/index.css is allowed at once. See docs/adr/0012-lint-guardrails.md.',
      ),
      ...deadClasses(
        'text',
        'This class does nothing, because src/index.css removes the default font sizes of Tailwind. Use a `--text-*` from src/index.css such as `text-base`, or an exact value such as `text-[1.2rem]`. A new `--text-*` in src/index.css is allowed at once. See docs/adr/0012-lint-guardrails.md.',
      ),
      ...deadClasses(
        'shadow',
        'This class does nothing, because src/index.css removes the default shadows of Tailwind. Use a `--shadow-*` from src/index.css such as `shadow-popup`. A new `--shadow-*` in src/index.css is allowed at once. See docs/adr/0012-lint-guardrails.md.',
      ),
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
// entry with restrictions is the same core rule under its own name.
const plugin = {
  rules: Object.fromEntries(
    Object.entries(guardrails).map(([name, { rule }]) => [
      name,
      rule ?? builtinRules.get('no-restricted-syntax'),
    ]),
  ),
};

export const guardrailConfigs = [
  { name: 'guardrails', plugins: { guardrails: plugin } },
  ...Object.entries(guardrails).map(([name, { files, ignores = [], restrictions = [] }]) => ({
    name: `guardrails/${name}`,
    files,
    ignores,
    rules: { [`guardrails/${name}`]: ['error', ...restrictions] },
  })),
];

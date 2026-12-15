import assert from 'node:assert/strict';
import { existsSync, globSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { ESLint } from 'eslint';
import { findDeadNames, findLiveClasses, themeParts } from './deadClasses.mjs';
import { guardrails } from './guardrails.mjs';

// Lints small samples with the real config, so that a rule that was relaxed or turned off by
// accident makes `pnpm lint` fail. A sample is [path, code], because the rules depend on the path.

const page = 'src/pages/home/HomePage.tsx';
const spec = 'e2e/home.spec.ts';
const styles = readFileSync('src/index.css', 'utf8');
const semanticColors = [...new Set(styles.match(/(?<=--color-)[a-z][\w-]*(?=:)/g))];

const deadNames = await findDeadNames(styles);

/** Leaves out the samples with a class that src/index.css has given a value since. */
const deadSamples = (list) =>
  list.filter(([part, name]) => deadNames[part].includes(name)).map(([, , code]) => [page, code]);

const unusedDisable = 'unused eslint-disable';

const samples = {
  'guardrails/no-effect': {
    fails: [
      [page, "export { useEffect } from 'react';"],
      [page, "import { useEffect } from 'react';"],
      [page, "import { useEffect as run } from 'react';"],
      [page, "import { useLayoutEffect } from 'react';"],
      [page, "import { useInsertionEffect } from 'react';"],
      [page, "import * as React from 'react'; React.useEffect(() => {});"],
      [page, "import React from 'react'; const { useEffect } = React;"],
      ['src/lib/useDraft.ts', "import { useEffect } from 'react';"],
    ],
    passes: [
      ['src/hooks/useTitle.tsx', "import { useEffect } from 'react';"],
      ['src/hooks/page/useTitle.ts', "import { useEffect } from 'react';"],
      [page, "import { useState } from 'react';"],
      ['src/hooks/useMouseTracker.ts', "import { useEffect } from 'react';"],
    ],
  },
  'guardrails/no-generic-effect-hook': {
    fails: [
      [
        'src/hooks/useX.ts',
        'const useX = (f, on) => { useEffect(() => { if (!on) return; f(); }, [f, on]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { useEffect(() => { try { f(); } catch { return; } }, [f]); };',
      ],
      ['src/hooks/useX.ts', 'const useX = (f) => useEffect(f, []);'],
      ['src/hooks/useX.ts', 'const useX = (f) => React.useLayoutEffect(f, []);'],
      ['src/hooks/useX.ts', 'const useX = (f, ...deps) => { useEffect(() => f(), [f]); };'],
      ['src/hooks/useX.ts', 'const useX = (f, v) => { useEffect(() => { f(v); }, [f, v]); };'],
      [
        'src/hooks/useX.ts',
        'const useX = (f, on) => { useEffect(() => { if (on) f(); }, [f, on]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (f, on) => { useEffect(() => { on && f(); }, [f, on]); };',
      ],
      ['src/hooks/useX.ts', 'const useX = (f) => { useEffect(() => { f?.(); }, [f]); };'],
      ['src/hooks/useX.ts', 'const useX = (f) => { useEffect(() => { void f(); }, [f]); };'],
      ['src/hooks/useX.ts', 'const useX = (f) => { useEffect(() => { return f(); }, [f]); };'],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { useEffect(() => { const stop = f(); return stop; }, [f]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { const r = useRef(f); useEffect(() => { r.current(); }, []); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { const r = useRef(f); useEffect(() => r.current?.(), []); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { const run = useEffectEvent(() => f()); useEffect(() => { run(); }, []); };',
      ],
      ['src/hooks/useX.ts', 'const useX = (f) => { const run = () => f(); useEffect(run, []); };'],
      ['src/hooks/useX.ts', 'function useX({ f }) { useEffect(() => { f(); }, [f]); }'],
      [
        'src/hooks/useX.ts',
        'const useX = (f: () => void) => { useEffect(() => { f!(); }, [f]); };',
      ],
      ['src/hooks/useX.ts', "export { useEffect } from 'react';"],
    ],
    passes: [
      [
        'src/hooks/useX.ts',
        'const once = (run) => run(); const useX = (t) => { useEffect(() => { once(() => { document.title = t; }); }, [t]); };',
      ],
      ['src/hooks/useX.ts', 'const useX = (k) => { useEffect(() => { scrollToTop(); }, [k]); };'],
      ['src/hooks/useX.ts', 'const useX = (k) => { useEffect(() => scrollToTop(), [k]); };'],
      [
        'src/hooks/useX.ts',
        'const scroll = () => window.scrollTo(0, 0); const useX = (k) => { useEffect(() => { scroll(); }, [k]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (t) => { const sync = () => { document.title = t; }; useEffect(sync, [t]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (text) => { const show = useToast(); useEffect(() => { show(text); }, [show, text]); };',
      ],
      [
        'src/hooks/useX.ts',
        "const useX = (f) => { useEffect(() => { const onKey = (event) => f(event); document.addEventListener('keydown', onKey); return () => document.removeEventListener('keydown', onKey); }, [f]); };",
      ],
      [
        'src/hooks/useX.ts',
        "const useX = (f) => { useEffect(() => { document.addEventListener('keydown', f); }, [f]); };",
      ],
      ['src/hooks/useX.ts', 'const useX = (f) => { useEffect(() => subscribe(() => f()), [f]); };'],
      [
        'src/hooks/useX.ts',
        'const useX = (f) => { const r = useRef(f); useEffect(() => { const timer = setInterval(() => r.current(), 1000); return () => clearInterval(timer); }, []); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (format, v) => { useEffect(() => { document.title = format(v); }, [format, v]); };',
      ],
      [
        'src/hooks/useX.ts',
        'const useX = (ref) => { useEffect(() => { ref.current?.focus(); }, [ref]); };',
      ],
    ],
  },
  'guardrails/no-double-assertion': {
    fails: [
      [page, 'const book = value as unknown as Book;'],
      ['src/api/searches.ts', 'const book = <Book>(<unknown>value);'],
      [spec, 'const book = value as unknown as Book;'],
    ],
    passes: [
      [page, 'const book = value as Book;'],
      [page, 'const book = value as unknown;'],
    ],
  },
  '@typescript-eslint/no-non-null-assertion': {
    fails: [
      [page, "document.getElementById('root')!.focus();"],
      [spec, 'const box = (await item.boundingBox())!;'],
    ],
    passes: [[page, "document.getElementById('root')?.focus();"]],
  },
  '@typescript-eslint/ban-ts-comment': {
    fails: [
      [page, '// @ts-expect-error\nconst a: string = 1;'],
      [page, '// @ts-ignore: a reason\nconst a: string = 1;'],
      [page, '// @ts-nocheck\nconst a: string = 1;'],
    ],
    passes: [[page, '// @ts-expect-error: the types of the package are wrong\nrun(1);']],
  },
  '@eslint-community/eslint-comments/require-description': {
    fails: [
      [page, '// eslint-disable-next-line no-console\nconsole.log(1);'],
      [page, '/* eslint-disable no-console */\nconsole.log(1);'],
      ['quality/report.mjs', 'debugger; // eslint-disable-line no-debugger'],
    ],
    passes: [[page, '// eslint-disable-next-line no-console -- a reason\nconsole.log(1);']],
  },
  '@eslint-community/eslint-comments/no-unlimited-disable': {
    fails: [
      [page, '/* eslint-disable */\nconsole.log(1);'],
      [page, '// eslint-disable-next-line -- a reason\nconsole.log(1);'],
    ],
    passes: [[page, '// eslint-disable-next-line no-console -- a reason\nconsole.log(1);']],
  },
  '@eslint-community/eslint-comments/no-restricted-disable': {
    fails: [
      [page, '// eslint-disable-next-line guardrails/no-web-storage -- a reason\nlocalStorage;'],
      [page, '/* eslint-disable @eslint-community/eslint-comments/no-use -- a reason */'],
    ],
    passes: [[page, '// eslint-disable-next-line no-console -- a reason\nconsole.log(1);']],
  },
  '@eslint-community/eslint-comments/no-use': {
    fails: [[page, '/* eslint guardrails/no-web-storage: off -- a reason */\nlocalStorage;']],
    passes: [[page, '// eslint-disable-next-line no-console -- a reason\nconsole.log(1);']],
  },
  [unusedDisable]: {
    fails: [[page, '// eslint-disable-next-line no-console -- a reason\nconst a = 1;']],
    passes: [[page, '// eslint-disable-next-line no-console -- a reason\nconsole.log(1);']],
  },
  'guardrails/no-web-storage': {
    fails: [
      [page, "window['localStorage'].getItem('order');"],
      [page, "localStorage.setItem('order', order);"],
      [page, "window.sessionStorage.getItem('order');"],
      [page, 'const { localStorage } = window;'],
    ],
    passes: [
      ['src/lib/theme.ts', "localStorage.getItem('theme');"],
      ['src/lib/applyTheme.mts', "localStorage.getItem('theme');"],
      ['e2e/theme.spec.ts', "localStorage.setItem('theme', 'purple');"],
    ],
  },
  'guardrails/no-context': {
    fails: [
      [page, "import { createContext } from 'react';"],
      [page, "import * as React from 'react'; React.createContext(null);"],
      ['src/lib/searchParams.ts', "import { createContext } from 'react';"],
    ],
    passes: [
      ['src/lib/toast.ts', "import { createContext } from 'react';"],
      [page, "import { useContext } from 'react';"],
    ],
  },
  'guardrails/no-backend-request': {
    fails: [
      [page, 'fetch(`/v1/searches?bookstores[]=${ids}`);'],
      [page, "window.fetch('/v1/searches');"],
      [page, 'recordedFetch(url);'],
      [page, 'const url = `${import.meta.env.VITE_API_BASE_URL}/v1/searches`;'],
      [page, 'const { VITE_API_BASE_URL } = import.meta.env;'],
      [page, 'new XMLHttpRequest();'],
    ],
    passes: [
      ['src/api/v2/searches.ts', 'recordedFetch(url);'],
      ['src/api/searches.ts', 'recordedFetch(`${import.meta.env.VITE_API_BASE_URL}/v1/`);'],
      ['src/lib/monitoring.ts', 'fetch(url);'],
      ['src/lib/sentry.ts', 'const url = import.meta.env.VITE_API_BASE_URL;'],
    ],
  },
  'guardrails/no-bracket-parameter': {
    fails: [
      ['src/api/v2/searches.ts', "params.append('bookstores[]', id);"],
      ['src/api/searches.ts', "params.append('bookstores[]', id);"],
      ['src/api/searches.ts', 'const query = `?bookstores[]=${ids}`;'],
      ['src/api/searches.ts', 'const query = `?bookstores%5B%5D=${ids}`;'],
    ],
    passes: [
      ['src/api/searches.ts', "params.append('bookstores', id);"],
      ['src/lib/searchParams.ts', "const ids = search['bookstores[]'];"],
    ],
  },
  'guardrails/no-retired-package': {
    fails: [
      ...[
        'antd',
        'antd/es/button',
        'styled-components',
        'styled-system',
        'polished',
        'react-css-theme-switcher',
        'recoil',
        'react-query',
        'react-router',
        'react-router-dom',
        'history',
        'query-string',
        'logrocket',
        'react-lazyload',
        'smoothscroll-polyfill',
        'react-gh-corner',
        'lodash/debounce',
        'lodash-es',
      ].map((name) => [page, `import something from '${name}';`]),
      [page, "const load = () => import('antd');"],
      [page, "export { Button } from 'antd';"],
      ['vite.config.mts', "import { darken } from 'polished';"],
    ],
    passes: [
      [page, "import { useQuery } from '@tanstack/react-query';"],
      [page, "import { Link } from '@tanstack/react-router';"],
    ],
  },
  'guardrails/no-icon-index': {
    fails: [
      [page, "import { faShare } from '@fortawesome/free-solid-svg-icons';"],
      [page, "import { faTwitter } from '@fortawesome/free-brands-svg-icons';"],
      [page, "import { faShare } from '@fortawesome/free-solid-svg-icons/index';"],
      [page, "import * as icons from '@fortawesome/free-regular-svg-icons';"],
    ],
    passes: [
      [page, "import { faShare } from '@fortawesome/free-solid-svg-icons/faShare';"],
      [page, "import type { IconDefinition } from '@fortawesome/fontawesome-svg-core';"],
    ],
  },
  'guardrails/no-hardcoded-color': {
    fails: [
      [page, "const box = { backgroundColor: 'white' };"],
      [page, "const box: CSSProperties = { color: 'red' };"],
      [page, "const box: React.CSSProperties = { color: 'red' };"],
      [page, '<svg fill="red" />;'],
      [page, '<path stroke="White" />;'],
      [page, '<path stroke={isOn ? "white" : undefined} />;'],
      [page, '<stop stopColor="rebeccapurple" />;'],
      [page, '<Icon color="tomato" />;'],
      [page, "<p style={{ backgroundColor: 'white' }} />;"],
      [page, "<p style={{ border: '1px solid black' }} />;"],
      [page, "<p style={{ color: isOn ? 'red' : undefined }} />;"],
      [page, "<p style={{ boxShadow: '0 0 4px black' }} />;"],
      [page, "<p style={{ '--shade-color': 'red' }} />;"],
      [page, "const titleStyle = { color: 'red' };"],
      [page, "element.style.color = 'red';"],
      [page, '<p className="text-[tomato]" />;'],
      [page, '<p className="bg-[crimson] bg-[lightgray]" />;'],
      [page, '<p className="hover:bg-[linear-gradient(to_right,white,transparent)]" />;'],
      [page, '<p className="shadow-[0_2px_8px_rgba(0,0,0,0.15)]" />;'],
      [page, '<p className="bg-[linear-gradient(90deg,_rgb(0,0,0),_hsl(0,0%,0%))]" />;'],
      [page, '<p className="border-b-[red]" />;'],
      [page, '<p className="shadow-[0_0_4px_black]" />;'],
      [page, '<p className="[color:white]" />;'],
      [page, "const border = '1px solid #333';"],
      [page, "const color = '#fff';"],
      [page, "const color = '#05B39C80';"],
      [page, "const color = 'rgb(0 0 0 / 0.5)';"],
      [page, 'const color = `rgba(0, 0, 0, ${alpha})`;'],
      ['src/lib/theme.ts', "const color = 'hsl(170 90% 40%)';"],
      [page, "const color = 'oklch(0.7 0.1 180)';"],
      [page, '<p className="bg-[#fff]" />;'],
      [page, '<p className={`hover:text-[rgb(0,0,0)] ${more}`} />;'],
      [page, '<p className="bg-[red]" />;'],
      [page, '<path fill="#fff" />;'],
    ],
    passes: [
      [page, '<rect fill="url(#red)" />;'],
      [page, '<p className="[grid-area:white]" />;'],
      [page, '<svg fill="none" stroke="currentColor" color="inherit" />;'],
      [page, '<svg fill="transparent" stroke="var(--color-white)" />;'],
      [page, "<p style={{ color: 'var(--color-red)', border: '1px solid currentColor' }} />;"],
      [page, "<p style={{ background: 'url(/images/white.png)', fontFamily: 'Red Hat' }} />;"],
      [page, '<p title="red" id="white" aria-label="black">red and white</p>;'],
      [page, "const bookTitle = 'black'; const bookstore = { name: 'red', color: kind };"],
      [page, '<p className="[mask-image:linear-gradient(to_right,black,transparent)]" />;'],
      [page, '<p className="mask-[linear-gradient(#000,transparent)] mask-b-from-[black]" />;'],
      [page, "<p style={{ maskImage: 'linear-gradient(#000, rgb(0 0 0 / 0))' }} />;"],
      [page, '<p className="data-[red]:hidden" />;'],
      [page, '<a href="#feed">a</a>;'],
      [page, '<g clipPath="url(#face)" />;'],
      [page, '<p className="bg-[center] text-[inherit]" />;'],
      [page, '<p className="mr-[0.75rem] bg-surface text-[2em] text-text-muted" />;'],
      [page, '<p className="bg-[var(--color-page)] border-[length:2px]" />;'],
      [page, '<a href="#results">#150</a>;'],
    ],
  },
  'guardrails/no-dead-class': {
    fails: deadSamples([
      ['radius', 'lg', '<p className="rounded-lg p-2" />;'],
      ['radius', 'md', '<p className="md:rounded-t-md" />;'],
      ['radius', 'xl', '<p className="-rounded-xl" />;'],
      ['radius', 'lg', '<p className="p-2 rounded-lg!" />;'],
      ['text', 'sm', '<p className="text-sm" />;'],
      ['text', '2xl', '<p className="hover:text-2xl/8" />;'],
      ['text', 'xl', '<p className="text-xl/[1.5]" />;'],
      ['text', 'sm', '<p className={`text-sm ${more}`} />;'],
      ['text', 'sm', "const classes = { 'text-sm': isSmall };"],
      ['shadow', 'md', '<p className="!shadow-md" />;'],
      ['shadow', 'md', '<p className="shadow-md/50" />;'],
      ['radius', '', '<p className="rounded p-2" />;'],
      ['radius', '', '<p className="hover:rounded-t" />;'],
      ['radius', '', "const buttonClass = 'p-2 rounded';"],
      ['radius', '', "const icon = { name: 'a', className: 'rounded text-warning' };"],
      ['radius', '', "const Card = ({ className = 'rounded p-2' }) => className;"],
      ['shadow', '', '<p className={isOpen ? "shadow/20" : ""} />;'],
      ['shadow', '', '<Dialog triggerClassName="p-2 shadow" />;'],
      ['shadow', '', '<Dialog classNames={{ root: "shadow" }} />;'],
      ['color', 'white', '<p className="bg-white" />;'],
      ['color', 'black', '<p className="p-2 text-black" />;'],
      ['color', 'gray-600', '<p className="text-gray-600 p-2" />;'],
      ['color', 'white', '<p className="hover:bg-white" />;'],
      ['color', 'red-500', '<p className="dark:md:bg-red-500" />;'],
      ['color', 'taupe-950', '<p className="data-[state=open]:text-taupe-950" />;'],
      ['color', 'slate-200', '<p className="border-slate-200/50" />;'],
      ['color', 'black', '<p className="bg-black/[0.5]" />;'],
      ['color', 'white', '<p className="!bg-white" />;'],
      ['color', 'white', '<p className="bg-white!" />;'],
      ['color', 'gray-600', '<p className={`text-gray-600 ${more}`} />;'],
      ['color', 'white', '<p className={`${more} border-x-white`} />;'],
      ['color', 'white', "const className = isOpen ? 'bg-white' : 'bg-surface';"],
      ['color', 'white', "const classes = { 'ring-offset-white': isOpen };"],
      ['color', 'sky-100', '<p className="via-sky-100 to-transparent" />;'],
      ['color', 'black', '<p className="inset-shadow-black" />;'],
    ]),
    passes: [
      [page, '<p className="rounded-full rounded-none rounded-t-full shadow-none" />;'],
      [
        page,
        '<p className="rounded-[4px] text-[14px]/[1.5] shadow-[0_1px_2px_var(--color-text)]" />;',
      ],
      [
        page,
        '<p className="text-left text-nowrap drop-shadow-md inset-shadow-sm text-shadow-sm" />;',
      ],
      [page, "const effect = 'shadow'; const text = 'A rounded box with a shadow';"],
      [page, '<Button shape="rounded" />;'],
      [page, "<p className={shape === 'rounded' ? 'rounded-full' : 'rounded-none'} />;"],
      [
        page,
        '<p className="bg-transparent text-current border-inherit fill-none stroke-current" />;',
      ],
      [page, '<p className="whitespace-nowrap text-text-muted border-border-on-primary" />;'],
      ...semanticColors.map((name) => [
        page,
        `<p className="bg-${name} hover:text-${name}/50" />;`,
      ]),
      [page, "const text = 'Read white-paper, black-and-white, and red-500.';"],
      [page, "import logo from '@/assets/text-black.svg';"],
    ],
  },
  'guardrails/no-focused-test': {
    fails: [
      [spec, "test.only('a', run);"],
      [spec, "test.describe.only('a', run);"],
      [spec, "describe.only('a', run);"],
      ['quality/some.spec.ts', "test.only('a', run);"],
    ],
    passes: [[spec, "test('a', run);"]],
  },
  'guardrails/no-unexplained-skip': {
    fails: [
      [spec, "test.skip(() => true, 'a reason');"],
      [spec, "test.skip(isMobile, ' ');"],
      [spec, 'test.skip(isMobile, ``);'],
      ['quality/some.spec.mts', "test.skip('a', run);"],
      [spec, "test.skip('a', run);"],
      [spec, 'test.skip();'],
      [spec, 'test.skip(isMobile);'],
      [spec, "test.skip(isMobile, '');"],
      [spec, "test.skip(true, 'a reason');"],
      [spec, "test.describe.skip('a', run);"],
      [spec, "test.fixme('a', run);"],
      [spec, 'test.fixme();'],
      ['quality/some.spec.ts', "test.skip('a', run);"],
    ],
    passes: [
      [spec, 'test.skip(isMobile, `${name} needs a wide page`);'],
      [spec, "test.skip(!process.env.VITE_SENTRY_DSN, 'Needs a build with VITE_SENTRY_DSN.');"],
      [spec, "test.skip(({ isMobile }) => isMobile, 'a reason');"],
      [spec, "test.fixme(isMobile, 'a reason');"],
    ],
  },
  'guardrails/no-fixed-wait': {
    fails: [
      [spec, 'await page.waitForTimeout(5000);'],
      ['quality/some.spec.ts', 'await page.waitForTimeout(5000);'],
    ],
    passes: [[spec, 'await page.clock.fastForward(5000);']],
  },
};

const eslint = new ESLint();

/** The ids of the rules that report an error in a sample. */
const lint = async ([filePath, code]) => {
  const [{ messages }] = await eslint.lintText(code, { filePath });
  const broken = messages.find(({ fatal }) => fatal);
  assert.ok(!broken, `The sample has a syntax error: ${broken?.message}\n${code}`);
  const errors = messages.filter(({ severity }) => severity === 2);
  return errors.map(({ ruleId, message }) =>
    !ruleId && message.startsWith('Unused eslint-disable') ? unusedDisable : ruleId,
  );
};

for (const [rule, { fails, passes }] of Object.entries(samples)) {
  test(rule, async () => {
    for (const sample of fails) {
      const ids = await lint(sample);
      assert.ok(ids.includes(rule), `${rule} should report this in ${sample.join(':\n')}`);
    }
    for (const sample of passes) {
      const ids = await lint(sample);
      assert.ok(!ids.includes(rule), `${rule} should allow this in ${sample.join(':\n')}`);
    }
  });
}

for (const [name, { ignores = [], restrictions, rule }] of Object.entries(guardrails)) {
  test(`guardrails/${name} is documented and has samples`, () => {
    assert.ok(samples[`guardrails/${name}`], 'Add samples to lint/guardrails.test.mjs.');
    const messages = rule
      ? Object.values(rule.meta.messages)
      : restrictions.map(({ message }) => message);
    for (const message of messages) {
      const adr = message.match(/docs\/adr\/[\w-]+\.md/)?.[0];
      assert.ok(adr && existsSync(adr), `The message must name an ADR that exists: ${message}`);
    }
    for (const path of ignores) {
      assert.ok(globSync(path).length, `No file needs the exception for ${path} any more.`);
    }
  });
}

test('guardrails/no-dead-class follows src/index.css', async () => {
  const added = { color: 'red-500', radius: 'lg', text: 'sm', shadow: '' };
  const values = Object.entries(added).map(
    ([part, name]) => `--${[part, name].filter(Boolean).join('-')}: 1px;`,
  );
  const names = await findDeadNames(`${styles} @theme { ${values.join(' ')} }`);
  for (const [part, name] of Object.entries(added)) {
    assert.ok(!names[part].includes(name), `A new --${part}-${name} should be allowed.`);
  }
});

test('guardrails/no-dead-class knows every part of the theme that src/index.css removes', async () => {
  const breakpoints = ['max-sm:flex', 'max-md:flex', 'max-lg:flex', 'max-xl:flex', 'max-2xl:flex'];
  assert.deepEqual(
    await findLiveClasses(styles, breakpoints),
    breakpoints,
    'A default breakpoint was removed, and classes with it do nothing. Add a rule for them.',
  );
  const parts = ['breakpoint', ...Object.keys(themeParts)];
  for (const [, name] of styles.matchAll(/--([\w*-]+):\s*initial/g)) {
    assert.ok(
      parts.some((part) => name.startsWith(`${part}-`)),
      `src/index.css removes --${name}, so classes with it do nothing. Add it to themeParts in lint/deadClasses.mjs.`,
    );
  }
});

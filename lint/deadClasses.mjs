import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compile } from 'tailwindcss';

// Tailwind leaves out a class whose theme value does not exist, and says nothing. src/index.css
// removes most default values, so many common classes have no effect. This asks Tailwind itself
// which ones, so that a value that is added to src/index.css later is allowed at once.

const require = createRequire(import.meta.url);

const sides = 's|e|t|r|b|l|ss|se|ee|es|tl|tr|br|bl';

/**
 * The parts of the theme that src/index.css removes. `utilities` are the classes that read a part,
 * `example` is one of them to try out, and `message` tells what to use instead.
 */
export const themeParts = {
  color: {
    example: 'bg',
    utilities:
      'bg|text|fill|stroke|accent|caret|decoration|divide|placeholder|from|via|to|outline|ring|ring-offset|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|border(-[a-z]{1,2})?|mask-[a-z]+(-from|-to)?|scrollbar-(thumb|track)',
    message:
      'This class does nothing, because src/index.css removes the default colors of Tailwind. Use a semantic class such as `bg-surface` or `text-text-muted`. The colors are listed in src/index.css. See docs/adr/0004-tailwind-and-radix-ui-replace-antd-and-css-in-js.md.',
  },
  radius: {
    example: 'rounded',
    utilities: `rounded(-(${sides}))?`,
    message:
      'This class does nothing, because src/index.css removes the default radii of Tailwind. Use `rounded-sm`, `rounded-full`, or an exact value such as `rounded-[8px]`. If you add a `--radius-*` to src/index.css, its class is allowed at once. See docs/adr/0012-lint-guardrails.md.',
  },
  text: {
    example: 'text',
    utilities: 'text',
    message:
      'This class does nothing, because src/index.css removes the default font sizes of Tailwind. Use `text-base`, `text-lg`, `text-title`, or an exact value such as `text-[1.2rem]`. If you add a `--text-*` to src/index.css, its class is allowed at once. See docs/adr/0012-lint-guardrails.md.',
  },
  shadow: {
    example: 'shadow',
    utilities: 'shadow',
    message:
      'This class does nothing, because src/index.css removes the default shadows of Tailwind. Use one that src/index.css defines, such as `shadow-popup`. If you add a `--shadow-*` there, its class is allowed at once. See docs/adr/0012-lint-guardrails.md.',
  },
};

/** The names that Tailwind gives to a part of its theme. It is empty for `--shadow` itself. */
const defaultNames = (part) =>
  [
    ...readFileSync(require.resolve('tailwindcss/theme.css'), 'utf8').matchAll(
      new RegExp(`^\\s*--${part}(?:-([a-z\\d]+(?:-[a-z\\d]+)*))?:`, 'gm'),
    ),
  ].map(([, name = '']) => name);

/** Returns which of these classes have an effect. It finds only names of letters, digits, `-` and `:`. */
export const findLiveClasses = async (stylesheet, classes) => {
  const { build } = await compile(stylesheet, {
    loadStylesheet: async (id, base) => {
      const path = require.resolve(id === 'tailwindcss' ? 'tailwindcss/index.css' : id);
      return { path, base, content: readFileSync(path, 'utf8') };
    },
  });
  const css = build(classes);
  return classes.filter((name) => css.includes(`.${name.replaceAll(':', '\\:')} {`));
};

/** Returns the default names without an effect, such as `{ radius: ['lg', …], … }`. */
export const findDeadNames = async (stylesheet) => {
  const parts = Object.entries(themeParts).map(([part, { example }]) => ({
    part,
    names: defaultNames(part),
    classOf: (name) => (name ? `${example}-${name}` : example),
  }));
  const live = new Set(
    await findLiveClasses(
      stylesheet,
      parts.flatMap(({ names, classOf }) => names.map(classOf)),
    ),
  );
  return Object.fromEntries(
    parts.map(({ part, names, classOf }) => [
      part,
      names.filter((name) => !live.has(classOf(name))),
    ]),
  );
};

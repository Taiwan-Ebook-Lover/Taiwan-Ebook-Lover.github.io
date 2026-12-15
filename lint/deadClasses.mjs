import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { compile } from 'tailwindcss';

// Tailwind leaves out a class whose theme value does not exist, and says nothing. src/index.css
// removes most default values, so many common classes have no effect. This asks Tailwind itself
// which ones, so that a value that is added to src/index.css later is allowed at once.

const require = createRequire(import.meta.url);

const sides = 's|e|t|r|b|l|ss|se|ee|es|tl|tr|br|bl';

/** The classes that read each part of the theme, and one of them to try out. */
export const themeParts = {
  color: {
    example: 'bg',
    utilities:
      'bg|text|fill|stroke|accent|caret|decoration|divide|placeholder|from|via|to|outline|ring|ring-offset|inset-ring|shadow|inset-shadow|drop-shadow|text-shadow|border(-[a-z]{1,2})?|mask-[a-z]+(-from|-to)?|scrollbar-(thumb|track)',
  },
  radius: { example: 'rounded', utilities: `rounded(-(${sides}))?` },
  text: { example: 'text', utilities: 'text' },
  shadow: { example: 'shadow', utilities: 'shadow' },
};

/** The names that Tailwind gives to a part of its theme. It is empty for `--shadow` itself. */
const defaultNames = (part) =>
  [
    ...readFileSync(require.resolve('tailwindcss/theme.css'), 'utf8').matchAll(
      new RegExp(`^\\s*--${part}(?:-([a-z\\d]+(?:-[a-z\\d]+)*))?:`, 'gm'),
    ),
  ].map(([, name = '']) => name);

/** Returns which of these classes have an effect with the given stylesheet. */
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

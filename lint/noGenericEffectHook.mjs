// A selector cannot tell the parameters of a hook from imported functions, so this is a rule.

const effectName = /^use(Layout|Insertion)?Effect$/;

const nameOf = (callee) => callee.property?.name ?? callee.name;

const isFunction = (node) => /^(ArrowFunction|Function)(Expression|Declaration)$/.test(node?.type);

/** `return`, `return stop`, or `if (…) return`. None of them does any work. */
const isPlainReturn = ({ type, argument, body, consequent, alternate }) => {
  if (type === 'IfStatement') return isPlainReturn(consequent) && !alternate;
  if (type === 'BlockStatement') return body.every(isPlainReturn);
  return type === 'ReturnStatement' && (!argument || argument.type === 'Identifier');
};

/** Removes what does not change which function is called, such as `void`, `?.` and `!`. */
const unwrap = (node) =>
  /^(ChainExpression|TSNonNullExpression|TSAsExpression)$/.test(node?.type)
    ? unwrap(node.expression)
    : /^(UnaryExpression|AwaitExpression)$/.test(node?.type)
      ? unwrap(node.argument)
      : node;

export const noGenericEffectHook = {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      generic:
        'This effect only calls a function that the hook was given, so any component could run any effect with it. Write what the effect does in the hook, and name the hook after that. Calling the function later, when an event happens, is fine. See docs/adr/0012-lint-guardrails.md.',
    },
  },
  create(context) {
    const { sourceCode } = context;
    let effect;

    const contains = ({ range: [start, end] }, { range }) => start <= range[0] && range[1] <= end;

    const definitionOf = (identifier) => {
      let scope = sourceCode.getScope(identifier);
      while (scope && !scope.set.has(identifier.name)) scope = scope.upper;
      return scope?.set.get(identifier.name).defs[0];
    };

    /** Whether calling this value does nothing but call a parameter of the hook. */
    const isGiven = (value, seen = new Set()) => {
      const node = unwrap(value);
      if (!node || seen.has(node)) return false;
      seen.add(node);
      if (isFunction(node)) return onlyCallsGiven(node.body, seen);
      if (node.type === 'CallExpression') {
        return (
          /^use(Callback|EffectEvent)$/.test(nameOf(node.callee)) &&
          isGiven(node.arguments[0], seen)
        );
      }
      if (node.type === 'MemberExpression') {
        if (node.property.name !== 'current' || node.object.type !== 'Identifier') return false;
        const ref = definitionOf(node.object)?.node.init;
        return (
          ref?.type === 'CallExpression' &&
          nameOf(ref.callee) === 'useRef' &&
          isGiven(ref.arguments[0], seen)
        );
      }
      if (node.type !== 'Identifier') return false;
      const definition = definitionOf(node);
      // A parameter of the hook around the effect, and not of a helper that the effect calls.
      if (definition?.type === 'Parameter') return contains(definition.node, effect);
      if (definition?.type === 'FunctionName') return isGiven(definition.node, seen);
      // Not `const { value } = …`, where the name is only a part of what the right side gives.
      return definition?.node.id?.type === 'Identifier' && isGiven(definition.node.init, seen);
    };

    /** Whether the code has a call of a parameter, and no work of its own. */
    const onlyCallsGiven = (code, seen) => {
      const node = unwrap(code);
      const every = (nodes) =>
        nodes.length > 0 && nodes.every((child) => onlyCallsGiven(child, seen));
      switch (node?.type) {
        case 'CallExpression':
          // A new set, because the same function can be called more than once.
          return isGiven(node.callee, new Set(seen));
        case 'BlockStatement':
          return every(node.body.filter((statement) => !isPlainReturn(statement)));
        case 'ExpressionStatement':
          return onlyCallsGiven(node.expression, seen);
        case 'ReturnStatement':
          return onlyCallsGiven(node.argument, seen);
        case 'VariableDeclaration':
          return every(node.declarations.map(({ init }) => init));
        case 'IfStatement':
        case 'ConditionalExpression':
          return every([node.consequent, node.alternate].filter(Boolean));
        case 'TryStatement':
          return onlyCallsGiven(node.block, seen);
        case 'LogicalExpression':
          return onlyCallsGiven(node.right, seen);
        default:
          return false;
      }
    };

    return {
      CallExpression(node) {
        if (!effectName.test(nameOf(node.callee))) return;
        effect = node;
        if (isGiven(node.arguments[0])) context.report({ node, messageId: 'generic' });
      },
      "ExportNamedDeclaration[source.value='react'] > ExportSpecifier"(node) {
        if (effectName.test(node.local.name)) context.report({ node, messageId: 'generic' });
      },
    };
  },
};

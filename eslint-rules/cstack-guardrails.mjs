import path from 'node:path'

function normalizePath(filePath) {
  return filePath.replace(/\\/g, '/')
}

const DEFAULT_LAYERS = [
  { name: 'shared', match: '/src/shared/', forbiddenTargets: ['client', 'server'] },
  { name: 'client', match: '/src/client/', forbiddenTargets: ['server'] },
  { name: 'server', match: '/src/server/', forbiddenTargets: ['client'] },
]

function detectLayer(normalizedFilePath, layers) {
  for (const layer of layers) {
    const trimmed = layer.match.endsWith('/') ? layer.match.slice(0, -1) : layer.match
    if (normalizedFilePath.includes(layer.match) || normalizedFilePath.endsWith(trimmed)) {
      return layer
    }
  }
  return null
}

const BANNED_TIMERS = new Set([
  'setTimeout',
  'setInterval',
  'requestAnimationFrame',
  'requestIdleCallback',
])

function getTimerCallName(node) {
  if (node.callee.type === 'Identifier' && BANNED_TIMERS.has(node.callee.name)) {
    return node.callee.name
  }
  if (
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier' &&
    BANNED_TIMERS.has(node.callee.property.name) &&
    node.callee.object.type === 'Identifier' &&
    (node.callee.object.name === 'window' || node.callee.object.name === 'globalThis')
  ) {
    return `${node.callee.object.name}.${node.callee.property.name}`
  }
  return null
}

export const cstackGuardrailsPlugin = {
  rules: {
    'no-comments': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow comments so code stays self-documenting and workarounds cannot hide behind prose.',
        },
        schema: [],
      },
      create(context) {
        return {
          Program() {
            const comments = context.sourceCode.getAllComments()
            for (const comment of comments) {
              context.report({
                loc: comment.loc,
                message:
                  'Comments go stale and hide workarounds. Remove this comment and express intent through clear names, types, or deterministic checks.',
              })
            }
          },
        }
      },
    },

    'no-cross-layer-imports': {
      meta: {
        type: 'problem',
        docs: {
          description: 'Enforce strict directory layer boundaries between architectural layers.',
        },
        schema: [
          {
            type: 'object',
            properties: {
              layers: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    name: { type: 'string' },
                    match: { type: 'string' },
                    forbiddenTargets: {
                      type: 'array',
                      items: { type: 'string' },
                    },
                  },
                  required: ['name', 'match', 'forbiddenTargets'],
                  additionalProperties: false,
                },
              },
              aliases: {
                type: 'object',
                additionalProperties: { type: 'string' },
              },
            },
            additionalProperties: false,
          },
        ],
      },
      create(context) {
        const layers = context.options[0]?.layers ?? DEFAULT_LAYERS
        const aliases = context.options[0]?.aliases ?? {}
        const filename = normalizePath(context.filename)
        const fromLayer = detectLayer(filename, layers)
        if (!fromLayer) return {}
        const forbidden = new Set(fromLayer.forbiddenTargets)

        function resolveSpecifier(specifier) {
          if (specifier.startsWith('.')) {
            return normalizePath(path.resolve(path.dirname(filename), specifier))
          }
          for (const [prefix, target] of Object.entries(aliases)) {
            if (specifier.startsWith(prefix)) {
              return normalizePath(`${target}${specifier.slice(prefix.length)}`)
            }
          }
          return null
        }

        function checkSource(sourceNode) {
          if (
            !sourceNode ||
            sourceNode.type !== 'Literal' ||
            typeof sourceNode.value !== 'string'
          ) {
            return
          }
          const resolved = resolveSpecifier(sourceNode.value)
          if (!resolved) return
          const toLayer = detectLayer(resolved, layers)
          if (toLayer && forbidden.has(toLayer.name)) {
            context.report({
              node: sourceNode,
              message: `Cross-layer import from '${fromLayer.name}' into '${toLayer.name}' is forbidden. Move shared types or pure logic into the shared layer instead.`,
            })
          }
        }

        return {
          ImportDeclaration(node) {
            checkSource(node.source)
          },
          ExportNamedDeclaration(node) {
            checkSource(node.source)
          },
          ExportAllDeclaration(node) {
            checkSource(node.source)
          },
          ImportExpression(node) {
            checkSource(node.source)
          },
        }
      },
    },

    'no-product-use-effect': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow direct useEffect in product components; confine effects to dedicated primitive hooks.',
        },
        schema: [],
      },
      create(context) {
        const reactNamespaces = new Set(['React'])
        return {
          ImportDefaultSpecifier(node) {
            if (node.parent.type === 'ImportDeclaration' && node.parent.source.value === 'react') {
              reactNamespaces.add(node.local.name)
            }
          },
          ImportNamespaceSpecifier(node) {
            if (node.parent.type === 'ImportDeclaration' && node.parent.source.value === 'react') {
              reactNamespaces.add(node.local.name)
            }
          },
          ImportSpecifier(node) {
            if (
              node.parent.type === 'ImportDeclaration' &&
              node.parent.source.value === 'react' &&
              node.imported.type === 'Identifier' &&
              node.imported.name === 'useEffect'
            ) {
              context.report({
                node,
                message:
                  'Direct useEffect in product components is forbidden. Derive state during render, run side effects in event handlers, or extract a reusable primitive hook into src/client/hooks/.',
              })
            }
          },
          CallExpression(node) {
            const isDirect = node.callee.type === 'Identifier' && node.callee.name === 'useEffect'
            const isMember =
              node.callee.type === 'MemberExpression' &&
              !node.callee.computed &&
              node.callee.object.type === 'Identifier' &&
              reactNamespaces.has(node.callee.object.name) &&
              node.callee.property.type === 'Identifier' &&
              node.callee.property.name === 'useEffect'
            if (isDirect || isMember) {
              context.report({
                node,
                message:
                  'Direct useEffect in product components is forbidden. Derive state during render, run side effects in event handlers, or extract a reusable primitive hook into src/client/hooks/.',
              })
            }
          },
        }
      },
    },

    'no-raw-timers': {
      meta: {
        type: 'problem',
        docs: {
          description:
            'Disallow raw imperative timers outside dedicated lifecycle-safe primitives.',
        },
        schema: [],
      },
      create(context) {
        return {
          CallExpression(node) {
            const timerName = getTimerCallName(node)
            if (!timerName) return
            context.report({
              node,
              message: `Raw imperative timer '${timerName}' is forbidden here. Use AbortSignal.timeout or node:timers/promises on the server, or a lifecycle-safe primitive in src/client/hooks/ on the client.`,
            })
          },
        }
      },
    },
  },
}

module.exports = function ({ types: t }) {
  return {
    visitor: {
      MemberExpression(path) {
        const { node } = path;

        // Case 1: import.meta.env  -> replace entire MemberExpression with globalThis.__IMPORT_META_ENV__
        if (t.isMetaProperty(node.object) && node.object.meta.name === 'import' && node.object.property.name === 'meta') {
          if (t.isIdentifier(node.property, { name: 'env' })) {
            path.replaceWith(t.memberExpression(t.identifier('globalThis'), t.identifier('__IMPORT_META_ENV__')));
          }
          return;
        }

        // Case 2: import.meta.env.SOMETHING -> node.object is MemberExpression(import.meta, env)
        if (t.isMemberExpression(node.object)) {
          const obj = node.object;
          if (t.isMetaProperty(obj.object) && obj.object.meta.name === 'import' && obj.object.property.name === 'meta') {
            if (t.isIdentifier(obj.property, { name: 'env' })) {
              const newObj = t.memberExpression(t.identifier('globalThis'), t.identifier('__IMPORT_META_ENV__'));
              path.replaceWith(t.memberExpression(newObj, node.property, node.computed));
            }
          }
        }
      }
    }
  };
};

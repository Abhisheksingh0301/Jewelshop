const app = require('./app');

function dumpRoutes(stack, prefix = '') {
  stack.forEach(layer => {
    if (layer.route) {
      const methods = Object.keys(layer.route.methods).filter(m => layer.route.methods[m]).map(m => m.toUpperCase()).join(', ');
      console.log(`${methods} ${prefix}${layer.route.path}`);
    } else if (layer.name === 'router' && layer.handle.stack) {
      let subPrefix = prefix;
      if (layer.regexp && layer.regexp.source !== '^\\/?$') {
        const raw = layer.regexp.source
          .replace('^\\/?', '')
          .replace('\\/?$', '')
          .replace(/\\\//g, '/');
        subPrefix += '/' + raw;
      }
      dumpRoutes(layer.handle.stack, subPrefix);
    }
  });
}

dumpRoutes(app._router.stack);

let engine;
/** The search and the assistant are ES modules shared with the front end, so they are imported, once. */
module.exports = () => { engine ||= Promise.all([import('./local/search.js'), import('./local/assistant.js')]).then(([s, a]) => ({ ...s, ...a })); return engine; };

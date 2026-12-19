'use strict';
// A hash identifies a section within the exact packaged local file, never a different page.
function trustedRenderer(actual,expected){return typeof actual==='string'&&typeof expected==='string'&&actual.split('#',1)[0]===expected}
module.exports={trustedRenderer};

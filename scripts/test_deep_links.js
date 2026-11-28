// Mock browser environment for JavaScriptCore
var window = {
  scrollTo: function() {},
  localStorage: {
    getItem: function() { return null; },
    setItem: function() {},
    removeItem: function() {}
  },
  location: {
    origin: 'https://volodiumparfum.ru',
    pathname: '/catalog.html',
    search: '',
    hash: ''
  },
  history: {
    pushState: function() {},
    replaceState: function() {}
  },
  addEventListener: function() {}
};
var localStorage = window.localStorage;
var document = {
  title: 'VOLODIUM PARFUM',
  body: { style: {} },
  documentElement: { style: {} },
  getElementById: function() { return null; },
  querySelectorAll: function() { return []; },
  querySelector: function() { return null; },
  addEventListener: function() {}
};
var navigator = {};

// Load perfumes data
load('assets/data/perfumes.js');

// Load app.js
load('assets/js/app.js');

function assert(condition, message) {
  if (!condition) {
    throw new Error('Assertion failed: ' + message);
  }
}

print('Testing findStorefrontItem and buildProductUrl...');

assert(typeof findStorefrontItem === 'function', 'findStorefrontItem should be a function');
assert(typeof buildProductUrl === 'function', 'buildProductUrl should be a function');

// 1. Exact ID match for perfume
var sisu = findStorefrontItem('vp-501166132292');
assert(sisu, 'Should find perfume by exact ID');
assert(sisu.name === 'Sisu', 'Name should be Sisu');

// 2. Numeric UID match for perfume
var sisuByUid = findStorefrontItem('501166132292');
assert(sisuByUid, 'Should find perfume by numeric UID');
assert(sisuByUid.id === 'vp-501166132292', 'ID should be vp-501166132292');

// 3. Exact ID match for aromabox (with Cyrillic)
var box = findStorefrontItem('box-нецитрусовый-аромабокс-для-него');
assert(box, 'Should find aromabox by exact ID');
assert(box.category === 'box', 'Category should be box');

// 4. Numeric UID match for aromabox
var boxByUid = findStorefrontItem('776250689083');
assert(boxByUid, 'Should find aromabox by numeric UID');
assert(boxByUid.category === 'box', 'Category should be box');

// 5. Test URL building
var sisuUrl = buildProductUrl(sisu);
assert(sisuUrl.indexOf('scent=vp-501166132292') !== -1, 'Expected scent query param in: ' + sisuUrl);

var boxUrl = buildProductUrl(box);
assert(boxUrl.indexOf('box=') !== -1, 'Expected box query param in: ' + boxUrl);

print('Testing Task 2: openProductModal and closeProductModal history sync...');
var pushedUrls = [];
var replacedUrls = [];
window.history.pushState = function(state, title, url) {
  pushedUrls.push({ state: state, title: title, url: url });
  window.location.search = url.split('?')[1] ? ('?' + url.split('?')[1]) : '';
};
window.history.replaceState = function(state, title, url) {
  replacedUrls.push({ state: state, title: title, url: url });
  window.location.search = url.split('?')[1] ? ('?' + url.split('?')[1]) : '';
};

var mockBackdrop = { classList: { add: function() {}, remove: function() {}, contains: function() { return false; } } };
var mockContent = { innerHTML: '', querySelectorAll: function() { return []; } };
document.getElementById = function(id) {
  if (id === 'productModalBackdrop') return mockBackdrop;
  if (id === 'productModalContent') return mockContent;
  return {
    addEventListener: function() {},
    classList: { add: function() {}, remove: function() {}, contains: function() { return false; } },
    style: {}
  };
};

// Open perfume modal
openProductModal('vp-501166132292');
assert(pushedUrls.length > 0, 'pushState should be called when opening modal');
var lastPush = pushedUrls[pushedUrls.length - 1];
assert(lastPush.url.indexOf('scent=vp-501166132292') !== -1, 'pushState URL should contain scent=vp-501166132292, got: ' + lastPush.url);
assert(document.title.indexOf('Sisu') !== -1, 'document.title should contain Sisu, got: ' + document.title);

// Close modal
closeProductModal();
assert(replacedUrls.length > 0, 'replaceState should be called when closing modal');
var lastReplace = replacedUrls[replacedUrls.length - 1];
assert(lastReplace.url.indexOf('scent=') === -1, 'replaceState URL should NOT contain scent=, got: ' + lastReplace.url);

print('Testing Task 3: initProductDeepLinking deep link parsing...');
assert(typeof initProductDeepLinking === 'function', 'initProductDeepLinking should be a function');

var lastOpenedModalItem = null;
var originalOpenModal = openProductModal;
openProductModal = function(id, updateUrl) {
  lastOpenedModalItem = id;
  originalOpenModal(id, updateUrl);
};

// Test 1: Query param ?scent=vp-501166132292
window.location.search = '?scent=vp-501166132292';
window.location.hash = '';
lastOpenedModalItem = null;
initProductDeepLinking();
assert(lastOpenedModalItem === 'vp-501166132292', 'Should auto-open modal for ?scent=vp-501166132292, got: ' + lastOpenedModalItem);

// Test 2: Numeric UID in query param ?scent=501166132292
window.location.search = '?scent=501166132292';
window.location.hash = '';
lastOpenedModalItem = null;
initProductDeepLinking();
assert(lastOpenedModalItem === 'vp-501166132292', 'Should auto-open modal for ?scent=501166132292 (numeric UID), got: ' + lastOpenedModalItem);

// Test 3: Box query param ?box=box-нецитрусовый-аромабокс-для-него
window.location.search = '?box=' + encodeURIComponent('box-нецитрусовый-аромабокс-для-него');
window.location.hash = '';
lastOpenedModalItem = null;
initProductDeepLinking();
assert(lastOpenedModalItem === 'box-нецитрусовый-аромабокс-для-него', 'Should auto-open modal for ?box=..., got: ' + lastOpenedModalItem);

// Test 4: Hash fragment #scent=vp-501166132292
window.location.search = '';
window.location.hash = '#scent=vp-501166132292';
lastOpenedModalItem = null;
initProductDeepLinking();
assert(lastOpenedModalItem === 'vp-501166132292', 'Should auto-open modal for hash #scent=..., got: ' + lastOpenedModalItem);

openProductModal = originalOpenModal;

print('Testing Review Findings (slugs, nonexistent query, hash cleanup, preserving params)...');

// 1. Nonexistent query must return null
var nonExistent = findStorefrontItem('random-nonexistent');
assert(nonExistent === null, 'Nonexistent query should return null, got: ' + (nonExistent ? nonExistent.id : 'null'));

// 2. Slug lookup for siu-sisu must resolve to Sisu
var siuSisu = findStorefrontItem('siu-sisu');
assert(siuSisu !== null, 'siu-sisu slug should resolve');
assert(siuSisu.id === 'vp-501166132292', 'siu-sisu should resolve to vp-501166132292, got: ' + (siuSisu ? siuSisu.id : 'null'));

// 3. Second aromabox without box- prefix
var secondBox = findStorefrontItem('нецитрусовый-аромабокс-для-нее');
assert(secondBox !== null, '2nd box without prefix should resolve');
assert(secondBox.id === 'box-нецитрусовый-аромабокс-для-нее', 'Should resolve to box-нецитрусовый-аромабокс-для-нее, got: ' + (secondBox ? secondBox.id : 'null'));

// 4. Preserving existing query parameters when opening/closing
window.location.search = '?category=women';
window.location.hash = '';
pushedUrls = [];
openProductModal('vp-501166132292');
var pushWithCat = pushedUrls[pushedUrls.length - 1];
assert(pushWithCat.url.indexOf('category=women') !== -1, 'Opening modal should preserve category=women, got: ' + pushWithCat.url);
assert(pushWithCat.url.indexOf('scent=vp-501166132292') !== -1, 'Opening modal should have scent param, got: ' + pushWithCat.url);

// 5. Closing should remove scent but keep category=women
replacedUrls = [];
closeProductModal();
var replaceWithCat = replacedUrls[replacedUrls.length - 1];
assert(replaceWithCat.url.indexOf('category=women') !== -1, 'Closing modal should keep category=women, got: ' + replaceWithCat.url);
assert(replaceWithCat.url.indexOf('scent=') === -1, 'Closing modal should remove scent, got: ' + replaceWithCat.url);

// 6. Closing should strip #scent= hash
window.location.search = '';
window.location.hash = '#scent=vp-501166132292';
replacedUrls = [];
closeProductModal();
var replaceNoHash = replacedUrls[replacedUrls.length - 1];
assert(replaceNoHash.url.indexOf('#scent=') === -1, 'Closing modal should strip #scent= hash, got: ' + replaceNoHash.url);

print('All Task 1, 2, 3 and Review Fix tests passed successfully!');

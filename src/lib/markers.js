/**
 * Project markers such as [image 1], [fa plus], [faq] and [stats].
 *
 * Enabled kinds stay one piece in the editor and are saved as the
 * marker string. A zero-width space beside a chip gives the caret a
 * place to stand; saving removes that space. The preview turns markers
 * into placeholders. Kinds that are not enabled stay ordinary text.
 */

var IMAGE_RE = /^\[\s*image\s+(\d+)\s*\]/i;
var GALLERY_RE = /^\[\s*gallery\s+(\d+)\s+(\d+)\s*\]/i;
var BLOG_RE = /^\[\s*blog\s+(\d+)\s*\]/i;
var FA_RE = /^\[\s*fa(?:\s+(solid|regular|brands?))?\s+([a-z0-9-]{1,64})\s*\]/i;
var FAQ_RE = /^\[\s*(\/?)\s*(faq|question|answer|q|a)\s*\]/i;
var STATS_RE = /^\[\s*(\/?)\s*stats\s*\]/i;
var STAT_CLOSE_RE = /^\[\s*\/\s*stat\s*\]/i;
var STAT_OPEN_RE = /^\[\s*stat\s+([^\]]+?)\s*\]/i;
var KIND_RE =
	/^\[\s*\/?\s*(image|gallery|blog|product|fa|faq|stats|stat|question|answer|q|a)\b/i;

var PARSERS = {
	image: parseImage,
	gallery: parseGallery,
	blog: parseBlog,
	product: parseProduct,
	fa: parseFa,
	faq: parseFaq,
	stats: parseStats
};

var ORDER = ['gallery', 'image', 'blog', 'product', 'fa', 'faq', 'stats'];

/**
 * Neutral placeholder rules. A preview bundle overrides them.
 * @type {string}
 */
export var placeholderCss =
	'.sceditor-marker-image,' +
	'.sceditor-marker-gallery,' +
	'.sceditor-marker-product,.sceditor-marker-blog{' +
	'display:block;box-sizing:border-box;margin:1em 0;padding:1.25em 1em;' +
	'border:1px dashed currentColor;border-radius:6px;text-align:center;' +
	'font-family:Consolas,"Courier New",monospace}' +
	'.sceditor-marker-kind{display:block;margin-bottom:.35em;font-size:12px;' +
	'letter-spacing:.12em;text-transform:uppercase;opacity:.7}' +
	'.sceditor-marker-num{display:block;font-size:32px;line-height:1}' +
	'.sceditor-marker-fa{display:inline-block;margin:0 .15em;padding:0 .4em;' +
	'border:1px solid currentColor;border-radius:3px;' +
	'font-family:Consolas,"Courier New",monospace;font-size:.85em;' +
	'line-height:1.5;white-space:nowrap;vertical-align:baseline}' +
	'.sceditor-marker-fa::before{content:"";display:inline-block;' +
	'width:.8em;height:.8em;margin-right:.35em;border:1px solid currentColor;' +
	'border-radius:2px;vertical-align:-.1em}' +
	'.sceditor-marker-fa-regular::before{border-style:dashed}' +
	'.sceditor-marker-fa-brands::before{border-radius:50%}' +
	'.sceditor-marker-faq,.sceditor-marker-stats{' +
	'display:inline-block;margin:0 .15em;padding:0 .4em;' +
	'border:1px solid currentColor;border-radius:3px;' +
	'font-family:Consolas,"Courier New",monospace;font-size:.85em;' +
	'line-height:1.5;white-space:nowrap;vertical-align:baseline}' +
	'.sceditor-preview-faq{margin:1em 0}' +
	'.sceditor-preview-faq__item{margin:0 0 .6em;' +
	'border:1px solid currentColor;border-radius:6px}' +
	'.sceditor-preview-faq__question{padding:.7em .9em;font-weight:700;' +
	'cursor:pointer}' +
	'.sceditor-preview-faq__answer{padding:0 .9em .8em}' +
	'.sceditor-preview-stats{display:flex;margin:1em 0;border:1px solid ' +
	'currentColor;border-radius:6px}' +
	'.sceditor-preview-stats__item{flex:1 1 0;min-width:0;padding:.8em .5em;' +
	'text-align:center}' +
	'.sceditor-preview-stats__item+.sceditor-preview-stats__item{' +
	'border-left:1px solid currentColor}' +
	'.sceditor-preview-stats__value{margin:0;font-size:2em;font-weight:700;' +
	'line-height:1.05;white-space:nowrap}' +
	'.sceditor-preview-stats__label{margin:.35em 0 0;font-size:.9em}';

/**
 * @param {string|Array<string>} value
 * @return {Object<string, boolean>}
 */
export function enabled(value) {
	var names = Array.isArray(value) ? value : String(value || '').split(',');
	var set = {};
	var i;
	var name;

	for (i = 0; i < names.length; i++) {
		name = String(names[i] || '').trim().toLowerCase();

		if (PARSERS[name]) {
			set[name] = true;
		}
	}

	return set;
}

/**
 * Replaces enabled markers with preview placeholders.
 * Markers inside tags are left alone.
 *
 * @param {string} html
 * @param {Object<string, boolean>} kinds
 * @return {string}
 */
export function placeholders(html, kinds) {
	if (!html || !hasEnabled(kinds)) {
		return html || '';
	}

	return scan(renderPreviewBlocks(html, kinds), kinds, previewHtml);
}

/**
 * Turns marker text in the editor into chips that cannot be split.
 *
 * @param {HTMLElement} root
 * @param {Object<string, boolean>} kinds
 */
export function protect(root, kinds) {
	var doc;
	var selection;
	var nodes;
	var walker;
	var node;
	var i;

	if (!root) {
		return;
	}

	if (!hasEnabled(kinds)) {
		labelBlocks(root);
		return;
	}

	doc = root.ownerDocument;
	selection = doc.defaultView && doc.defaultView.getSelection ?
		doc.defaultView.getSelection() :
		(doc.getSelection ? doc.getSelection() : null);
	nodes = [];
	walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
	node = walker.nextNode();

	while (node) {
		nodes.push(node);
		node = walker.nextNode();
	}

	for (i = 0; i < nodes.length; i++) {
		protectNode(nodes[i], kinds, selection);
	}

	ensureCaretSlots(root);
	joinOpenBlocks(root);
	splitClosedBlocks(root);
	ensureCaretSlots(root);
	groupStructures(root);
	labelBlocks(root);
}

/**
 * Puts chips back to their marker strings.
 *
 * @param {HTMLElement} root
 */
export function expand(root) {
	var nodes;
	var i;
	var el;
	var text;

	if (!root || !root.querySelectorAll) {
		return;
	}

	stripEmptyStructures(root);
	collapseStructures(root);

	nodes = root.querySelectorAll('[data-sceditor-marker]');

	for (i = nodes.length - 1; i >= 0; i--) {
		el = nodes[i];
		text = el.getAttribute('data-sceditor-marker') || el.textContent;
		stripSlotEdge(el.previousSibling, true);
		stripSlotEdge(el.nextSibling, false);
		el.parentNode.replaceChild(
			root.ownerDocument.createTextNode(text),
			el
		);
	}
}

/**
 * Names a paragraph that holds only a picture or only one marker kind.
 * The class is editor chrome. clearBlockLabels() removes it before save.
 *
 * @param {HTMLElement} root
 */
export function labelBlocks(root) {
	var children;
	var el;
	var kind;
	var i;

	if (!root || !root.children) {
		return;
	}

	wrapLooseImages(root);
	stripEditorChrome(root, false);
	children = root.children;

	for (i = 0; i < children.length; i++) {
		el = children[i];

		if (el.nodeName !== 'P' || isNlf(el)) {
			continue;
		}

		kind = blockKind(el);

		if (kind) {
			el.classList.add('sceditor-block-' + kind);
		}
	}

	syncDragHandles(root);
}

/**
 * A bare image is its own block. The gutter label is a pseudo-element,
 * and those do not render on an img, so the image goes into a paragraph.
 *
 * @param {HTMLElement} root
 */
function wrapLooseImages(root) {
	var groups = [];
	var group = [];
	var child = root.firstChild;
	var next;
	var images;
	var node;
	var paragraph;
	var i;
	var j;

	function flush() {
		if (imageRun(group)) {
			groups.push(group);
		}

		group = [];
	}

	while (child) {
		next = child.nextSibling;

		if (isRunFiller(child) || isImageNode(child)) {
			if (group.length || isImageNode(child)) {
				group.push(child);
			}
		} else if (isInlineNode(child) ||
				(child.nodeType === 3 && /\S/.test(child.nodeValue || ''))) {
			group.push(child);
		} else {
			flush();
		}

		child = next;
	}

	flush();

	for (i = 0; i < groups.length; i++) {
		images = groups[i];

		for (j = 0; j < images.length; j++) {
			node = images[j];

			if (isImageNode(node)) {
				paragraph = root.ownerDocument.createElement('p');
				node.parentNode.insertBefore(paragraph, node);
				paragraph.appendChild(node);
			} else if (node.parentNode) {
				node.parentNode.removeChild(node);
			}
		}
	}
}

/**
 * Whitespace and line breaks can sit between stacked images.
 * Links and other text must stay in the same paragraph as an image.
 *
 * @param {Array<Node>} group
 * @return {boolean}
 */
function imageRun(group) {
	var found = false;
	var i;
	var node;

	for (i = 0; i < group.length; i++) {
		node = group[i];

		if (isRunFiller(node)) {
			continue;
		}

		if (!isImageNode(node)) {
			return false;
		}

		found = true;
	}

	return found;
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isImageNode(node) {
	return !!(node && node.nodeType === 1 && node.nodeName === 'IMG');
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isRunFiller(node) {
	if (!node) {
		return false;
	}

	if (node.nodeType === 3) {
		return !/\S/.test(node.nodeValue || '');
	}

	return node.nodeType === 1 && node.nodeName === 'BR';
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isInlineNode(node) {
	var name;

	if (!node || node.nodeType !== 1 || isImageNode(node)) {
		return false;
	}

	name = node.nodeName;

	if (name === 'P' || name === 'DIV' || name === 'BLOCKQUOTE' ||
			name === 'UL' || name === 'OL' || name === 'TABLE' ||
			name === 'PRE' || name === 'HR' || name === 'FIGURE' ||
			name === 'SECTION' || name === 'ARTICLE' ||
			(name.charAt(0) === 'H' && name.length === 2)) {
		return false;
	}

	if (node.classList && (node.classList.contains('sceditor-rail') ||
			node.classList.contains('sceditor-drop') ||
			node.classList.contains('sceditor-ghost'))) {
		return false;
	}

	return true;
}

/**
 * @param {HTMLElement} root
 */
export function clearBlockLabels(root) {
	stripEditorChrome(root, true);
}

/**
 * Drops editor chrome. The rail stays while blocks are being renamed
 * so a later pass can move the existing grips instead of rebuilding them.
 *
 * @param {HTMLElement} root
 * @param {boolean} includeRail
 */
function stripEditorChrome(root, includeRail) {
	var chrome;
	var nodes;
	var i;

	if (!root || !root.querySelectorAll) {
		return;
	}

	chrome = root.querySelectorAll(includeRail ?
		'.sceditor-rail, .sceditor-drop, .sceditor-ghost, .sceditor-table-ui' :
		'.sceditor-drop, .sceditor-ghost');

	for (i = chrome.length - 1; i >= 0; i--) {
		chrome[i].parentNode.removeChild(chrome[i]);
	}

	nodes = root.querySelectorAll('.is-drag-source, .is-table-source');

	for (i = 0; i < nodes.length; i++) {
		nodes[i].classList.remove('is-drag-source');
		nodes[i].classList.remove('is-table-source');
	}

	nodes = root.querySelectorAll('[class*="sceditor-block-"]');

	for (i = 0; i < nodes.length; i++) {
		stripBlockClass(nodes[i]);
	}

	if (!includeRail) {
		return;
	}

	nodes = root.querySelectorAll(
		'[class*="sceditor-structure"], [data-sceditor-structure]'
	);

	for (i = 0; i < nodes.length; i++) {
		stripStructureChrome(nodes[i]);
	}
}

/**
 * @param {HTMLElement} el
 */
function stripStructureChrome(el) {
	var remove = [];
	var i;
	var name;

	if (!el) {
		return;
	}

	el.removeAttribute('data-sceditor-structure');

	if (!el.classList) {
		return;
	}

	for (i = 0; i < el.classList.length; i++) {
		name = el.classList.item(i);

		if (name.indexOf('sceditor-structure') === 0) {
			remove.push(name);
		}
	}

	for (i = 0; i < remove.length; i++) {
		el.classList.remove(remove[i]);
	}

	if (!el.classList.length) {
		el.removeAttribute('class');
	}
}

/**
 * The iframe has a box. A hidden frame reports every offset as zero,
 * which would pile every grip on the first line.
 *
 * @param {HTMLElement} root
 * @return {boolean}
 */
function frameLaidOut(root) {
	var view = root.ownerDocument && root.ownerDocument.defaultView;
	var frame = view && view.frameElement;

	return !frame || frame.getClientRects().length > 0;
}

/**
 * @param {HTMLElement} root
 * @return {HTMLElement|null}
 */
function findRail(root) {
	var i;
	var el;

	for (i = 0; i < root.children.length; i++) {
		el = root.children[i];

		if (el.classList && el.classList.contains('sceditor-rail')) {
			return el;
		}
	}

	return null;
}

/**
 * Six-dot grips for the blocks that sit directly in the body.
 * Tops are measured from the current layout. The rail is editor
 * chrome and is removed before save.
 *
 * @param {HTMLElement} root
 */
function syncDragHandles(root) {
	var doc = root.ownerDocument;
	var blocks = [];
	var tops = [];
	var rail;
	var handles;
	var handle;
	var child;
	var same;
	var i;

	if (!frameLaidOut(root)) {
		return;
	}

	for (i = 0; i < root.children.length; i++) {
		child = root.children[i];

		if (!isDraggableBlock(child)) {
			continue;
		}

		blocks.push(child);
		tops.push((child.offsetTop + 2) + 'px');
	}

	rail = findRail(root);

	if (rail && rail.children.length === tops.length) {
		handles = rail.children;
		same = true;

		for (i = 0; same && i < tops.length; i++) {
			if (handles[i].style.top !== tops[i]) {
				same = false;
			}
		}

		if (same) {
			return;
		}

		for (i = 0; i < tops.length; i++) {
			handles[i].style.top = tops[i];
		}

		return;
	}

	if (!rail) {
		rail = doc.createElement('div');
		rail.className = 'sceditor-rail';
		rail.setAttribute('contenteditable', 'false');
		rail.setAttribute('aria-hidden', 'true');
		root.appendChild(rail);
	}

	while (rail.firstChild) {
		rail.removeChild(rail.firstChild);
	}

	for (i = 0; i < blocks.length; i++) {
		handle = doc.createElement('span');
		handle.className = 'sceditor-drag';
		handle.setAttribute('contenteditable', 'false');
		handle.style.top = tops[i];
		rail.appendChild(handle);
	}
}

/**
 * @param {HTMLElement} el
 * @return {boolean}
 */
export function isDraggableBlock(el) {
	var name;

	if (!el || el.nodeType !== 1 || isNlf(el) || isRail(el)) {
		return false;
	}

	if (el.classList && (el.classList.contains('sceditor-ghost') ||
			el.classList.contains('sceditor-table-ui'))) {
		return false;
	}

	name = el.nodeName;

	return name === 'P' || name === 'DIV' || name === 'BLOCKQUOTE' ||
		name === 'UL' || name === 'OL' || name === 'TABLE' ||
		name === 'PRE' || name === 'HR' || name === 'IMG' ||
		(name.charAt(0) === 'H' && name.length === 2);
}

/**
 * Chip that Backspace (direction -1) or Delete (direction 1) removes.
 *
 * @param {Range} range
 * @param {number} direction
 * @return {HTMLElement|null}
 */
export function adjacentMarker(range, direction) {
	var node;
	var offset;
	var atStart;
	var atEnd;
	var onlySlot;

	if (!range || !range.collapsed) {
		return null;
	}

	node = range.startContainer;
	offset = range.startOffset;

	if (node.nodeType === 3) {
		atStart = offset === 0;
		atEnd = offset === (node.nodeValue || '').length;
		onlySlot = isCaretSlot(node);

		if (direction < 0 && (atStart || onlySlot)) {
			return nearestMarker(node.previousSibling, direction);
		}

		if (direction > 0 && (atEnd || onlySlot)) {
			return nearestMarker(node.nextSibling, direction);
		}

		return null;
	}

	if (node.nodeType === 1) {
		return nearestMarker(
			node.childNodes[direction < 0 ? offset - 1 : offset],
			direction
		);
	}

	return null;
}

/**
 * Removes a chip and leaves the caret where it stood.
 *
 * @param {HTMLElement} chip
 */
export function removeChip(chip) {
	var parent = chip && chip.parentNode;
	var doc;
	var selection;
	var range;
	var prev;
	var next;
	var ref;

	if (!parent) {
		return;
	}

	prev = chip.previousSibling;
	next = chip.nextSibling;

	if (isCaretSlot(prev)) {
		parent.removeChild(prev);
	}

	if (isCaretSlot(next)) {
		parent.removeChild(next);
	}

	ref = chip.nextSibling;
	parent.removeChild(chip);

	doc = parent.ownerDocument;
	range = doc.createRange();

	if (!parent.firstChild && parent !== doc.body) {
		ref = doc.createElement('br');
		parent.appendChild(ref);
		range.setStartBefore(ref);
	} else if (ref && ref.parentNode === parent) {
		if (ref.nodeType === 3) {
			range.setStart(ref, 0);
		} else {
			range.setStartBefore(ref);
		}
	} else if (parent.lastChild && parent.lastChild.nodeType === 3) {
		range.setStart(parent.lastChild, parent.lastChild.nodeValue.length);
	} else if (parent.lastChild) {
		range.setStartAfter(parent.lastChild);
	} else {
		range.setStart(parent, 0);
	}

	range.collapse(true);
	selection = doc.defaultView && doc.defaultView.getSelection();

	if (!selection) {
		return;
	}

	selection.removeAllRanges();
	selection.addRange(range);
}

/**
 * @param {string} html
 * @param {Object<string, boolean>} kinds
 * @param {function(Object): string} render
 * @return {string}
 */
function scan(html, kinds, render) {
	var out = '';
	var i = 0;
	var len = html.length;
	var raw = 0;

	while (i < len) {
		if (html.charAt(i) === '<') {
			var tagEnd = html.indexOf('>', i + 1);
			var tagTo = tagEnd === -1 ? len : tagEnd + 1;
			var piece = html.slice(i, tagTo);
			var only = raw ? null : onlyMarkerParagraph(html, i, kinds);

			if (only) {
				out += render(only.marker);
				i = only.end;
				continue;
			}

			raw = rawDepth(raw, piece);
			out += piece;
			i = tagTo;
			continue;
		}

		if (!raw && html.charAt(i) === '[') {
			var marker = readMarker(html, i, kinds);

			if (marker) {
				out += render(marker);
				i += marker.raw.length;
				continue;
			}
		}

		var nextTag = html.indexOf('<', i);
		var nextMark = raw ? -1 : html.indexOf('[', i + 1);
		var cut = len;

		if (nextTag !== -1 && nextTag < cut) {
			cut = nextTag;
		}

		if (nextMark !== -1 && nextMark < cut) {
			cut = nextMark;
		}

		if (cut === i) {
			out += html.charAt(i);
			i++;
			continue;
		}

		out += html.slice(i, cut);
		i = cut;
	}

	return out;
}

/**
 * Markers inside pre, code, script and style stay as text.
 *
 * @param {number} depth
 * @param {string} tag
 * @return {number}
 */
function rawDepth(depth, tag) {
	var match = /^<\s*(\/?)\s*([a-z0-9]+)/i.exec(tag);
	var name;

	if (!match) {
		return depth;
	}

	name = match[2].toLowerCase();

	if (name !== 'pre' && name !== 'code' &&
			name !== 'script' && name !== 'style') {
		return depth;
	}

	if (match[1]) {
		return Math.max(0, depth - 1);
	}

	if (/\/>\s*$/.test(tag)) {
		return depth;
	}

	return depth + 1;
}

/**
 * A paragraph whose only content is one marker becomes the block itself.
 *
 * @param {string} html
 * @param {number} index
 * @param {Object<string, boolean>} kinds
 * @return {{marker: Object, end: number}|null}
 */
function onlyMarkerParagraph(html, index, kinds) {
	var open = /^<p\b[^>]*>/i.exec(html.slice(index));
	var close;
	var inner;
	var trimmed;
	var marker;

	if (!open) {
		return null;
	}

	close = html.toLowerCase().indexOf('</p>', index + open[0].length);

	if (close === -1) {
		return null;
	}

	inner = html.slice(index + open[0].length, close);
	trimmed = inner.replace(/^\s+|\s+$/g, '');
	marker = trimmed.charAt(0) === '[' ?
		readMarker(trimmed, 0, kinds) : null;

	if (!marker || marker.raw.length !== trimmed.length) {
		return null;
	}

	if (marker.kind === 'fa' || marker.kind === 'faq' ||
			marker.kind === 'stats') {
		return null;
	}

	return {
		marker: marker,
		end: close + 4
	};
}

/**
 * @param {Text} textNode
 * @param {Object<string, boolean>} kinds
 * @param {Selection} selection
 */
function protectNode(textNode, kinds, selection) {
	var text;
	var parts;
	var doc;
	var frag;
	var caret;
	var pos;
	var i;
	var part;
	var el;
	var len;
	var placed;

	if (!textNode.parentNode || skipText(textNode)) {
		return;
	}

	text = textNode.nodeValue;

	if (!text || text.indexOf('[') === -1) {
		return;
	}

	parts = splitParts(text, kinds);

	if (!parts) {
		return;
	}

	doc = textNode.ownerDocument;
	frag = doc.createDocumentFragment();
	caret = null;

	if (selection && selection.isCollapsed &&
			selection.anchorNode === textNode) {
		caret = selection.anchorOffset;
	}

	pos = 0;
	placed = null;

	for (i = 0; i < parts.length; i++) {
		part = parts[i];

		if (part.marker) {
			el = chip(doc, part.marker);
			len = part.marker.raw.length;
		} else {
			el = doc.createTextNode(part.text);
			len = part.text.length;
		}

		frag.appendChild(el);

		if (caret !== null && caret >= pos && caret <= pos + len) {
			placed = {
				el: el,
				offset: caret - pos,
				chip: !!part.marker
			};
		}

		pos += len;
	}

	textNode.parentNode.replaceChild(frag, textNode);

	if (!placed || !selection) {
		return;
	}

	restoreCaret(doc, selection, placed);
}

/**
 * @param {Document} doc
 * @param {Selection} selection
 * @param {{el: Node, offset: number, chip: boolean}} placed
 */
function restoreCaret(doc, selection, placed) {
	var range = doc.createRange();

	if (placed.chip || placed.el.nodeType !== 3) {
		if (placed.offset === 0) {
			range.setStartBefore(placed.el);
		} else {
			range.setStartAfter(placed.el);
		}
	} else {
		range.setStart(
			placed.el,
			Math.min(placed.offset, placed.el.nodeValue.length)
		);
	}

	range.collapse(true);
	selection.removeAllRanges();
	selection.addRange(range);
}

/**
 * @param {string} text
 * @param {Object<string, boolean>} kinds
 * @return {Array|null}
 */
function splitParts(text, kinds) {
	var parts = [];
	var i = 0;
	var found = false;

	while (i < text.length) {
		var bracket = text.indexOf('[', i);
		var marker;

		if (bracket === -1) {
			parts.push({ text: text.slice(i) });
			break;
		}

		if (bracket > i) {
			parts.push({ text: text.slice(i, bracket) });
		}

		marker = readMarker(text, bracket, kinds);

		if (!marker) {
			parts.push({ text: '[' });
			i = bracket + 1;
			continue;
		}

		found = true;
		parts.push({ marker: marker });
		i = bracket + marker.raw.length;
	}

	return found ? parts : null;
}

/**
 * @param {Text} node
 * @return {boolean}
 */
function skipText(node) {
	var parent = node.parentNode;

	while (parent && parent.nodeType === 1) {
		var name = parent.nodeName;

		if (name === 'PRE' || name === 'CODE' ||
				name === 'SCRIPT' || name === 'STYLE') {
			return true;
		}

		if (parent.classList &&
				parent.classList.contains('sceditor-marker')) {
			return true;
		}

		parent = parent.parentNode;
	}

	return false;
}

/**
 * @param {string} html
 * @param {number} index
 * @param {Object<string, boolean>} kinds
 * @return {Object|null}
 */
function readMarker(html, index, kinds) {
	var slice = html.slice(index);
	var i;
	var kind;
	var marker;

	for (i = 0; i < ORDER.length; i++) {
		kind = ORDER[i];

		if (!kinds[kind]) {
			continue;
		}

		marker = PARSERS[kind](slice);

		if (marker) {
			return marker;
		}
	}

	return null;
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseImage(slice) {
	var match = IMAGE_RE.exec(slice);

	if (!match) {
		return null;
	}

	return {
		raw: match[0],
		kind: 'image',
		source: '[image ' + match[1] + ']',
		num: match[1]
	};
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseGallery(slice) {
	var match = GALLERY_RE.exec(slice);

	if (!match) {
		return null;
	}

	return {
		raw: match[0],
		kind: 'gallery',
		source: '[gallery ' + match[1] + ' ' + match[2] + ']',
		num: match[1] + '\u2013' + match[2]
	};
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseProduct(slice) {
	var match = /^\[\s*product\s+([a-z_]\w*\.[a-z_]\w*)\s+([1-9]\d{0,18})\s*\]/i.exec(slice);

	return match && {
		raw: match[0],
		kind: 'product',
		source: '[product ' + match[1].toLowerCase() + ' ' + match[2] + ']',
		num: match[1].toLowerCase() + ' ' + match[2]
	};
}

function parseBlog(slice) {
	var match = BLOG_RE.exec(slice);

	if (!match) {
		return null;
	}

	return {
		raw: match[0],
		kind: 'blog',
		source: '[blog ' + match[1] + ']',
		num: match[1]
	};
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseFa(slice) {
	var match = FA_RE.exec(slice);
	var style;
	var name;
	var source;

	if (!match) {
		return null;
	}

	style = (match[1] || 'solid').toLowerCase();
	name = match[2].toLowerCase();

	if (style === 'brand') {
		style = 'brands';
	}

	source = match[1] ?
		'[fa ' + style + ' ' + name + ']' :
		'[fa ' + name + ']';

	return {
		raw: match[0],
		kind: 'fa',
		source: source,
		style: style,
		name: name
	};
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseFaq(slice) {
	var match = FAQ_RE.exec(slice);
	var slash;
	var name;

	if (!match) {
		return null;
	}

	slash = match[1] ? '/' : '';
	name = match[2].toLowerCase();

	return {
		raw: match[0],
		kind: 'faq',
		source: '[' + slash + name + ']',
		num: slash + name
	};
}

/**
 * @param {string} slice
 * @return {Object|null}
 */
function parseStats(slice) {
	var match = STATS_RE.exec(slice);
	var value;

	if (match) {
		return {
			raw: match[0],
			kind: 'stats',
			source: match[1] ? '[/stats]' : '[stats]',
			num: match[1] ? '/stats' : 'stats'
		};
	}

	match = STAT_CLOSE_RE.exec(slice);

	if (match) {
		return {
			raw: match[0],
			kind: 'stats',
			source: '[/stat]',
			num: '/stat'
		};
	}

	match = STAT_OPEN_RE.exec(slice);

	if (!match) {
		return null;
	}

	value = match[1].replace(/^\s+|\s+$/g, '').replace(/\s+/g, ' ');

	if (!value) {
		return null;
	}

	return {
		raw: match[0],
		kind: 'stats',
		source: '[stat ' + value + ']',
		num: value
	};
}

/**
 * @param {Object} marker
 * @return {string}
 */
function previewHtml(marker) {
	if (marker.kind === 'fa') {
		return '<span class="sceditor-marker sceditor-marker-fa ' +
			'sceditor-marker-fa-' + escapeHtml(marker.style) + '">' +
			'<span class="sceditor-marker-name">' +
			escapeHtml(marker.name) + '</span></span>';
	}

	if (marker.kind === 'faq' || marker.kind === 'stats') {
		return '<span class="sceditor-marker sceditor-marker-' +
			marker.kind + '">' + escapeHtml(marker.source) + '</span>';
	}

	return '<span class="sceditor-marker sceditor-marker-' + marker.kind +
		'"><span class="sceditor-marker-kind">' + marker.kind +
		'</span><span class="sceditor-marker-num">' +
		escapeHtml(marker.num) + '</span></span>';
}

/**
 * @param {HTMLElement} el
 * @return {boolean}
 */
function isNlf(el) {
	return !!(el.classList && el.classList.contains('sceditor-nlf'));
}

/**
 * @param {HTMLElement} el
 * @return {boolean}
 */
function isRail(el) {
	return !!(el.classList && (el.classList.contains('sceditor-rail') ||
		el.classList.contains('sceditor-drop')));
}

/**
 * @param {HTMLElement} el
 * @return {boolean}
 */
function isIgnored(el) {
	return !!(el.classList && (
		el.classList.contains('sceditor-nlf') ||
		el.classList.contains('sceditor-ignore')
	));
}

/**
 * @param {HTMLElement} el
 */
function stripBlockClass(el) {
	var remove = [];
	var i;
	var name;

	if (!el || !el.classList) {
		return;
	}

	for (i = 0; i < el.classList.length; i++) {
		name = el.classList.item(i);

		if (name.indexOf('sceditor-block-') === 0) {
			remove.push(name);
		}
	}

	for (i = 0; i < remove.length; i++) {
		el.classList.remove(remove[i]);
	}

	if (!el.classList.length) {
		el.removeAttribute('class');
	}
}

/**
 * Text outside marker chips, without caret spaces.
 *
 * @param {HTMLElement} el
 * @return {string}
 */
function plainText(el) {
	var doc = el.ownerDocument;
	var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
	var out = '';
	var node = walker.nextNode();

	while (node) {
		if (!insideMarker(node)) {
			out += node.nodeValue || '';
		}

		node = walker.nextNode();
	}

	return out.replace(/\u200B/g, '').replace(/\s+/g, '');
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function insideMarker(node) {
	var parent = node.parentNode;

	while (parent && parent.nodeType === 1) {
		if (parent.classList && parent.classList.contains('sceditor-marker')) {
			return true;
		}

		parent = parent.parentNode;
	}

	return false;
}

/**
 * @param {HTMLElement} el
 * @return {Array<HTMLElement>}
 */
function elementChildren(el) {
	var list = [];
	var child = el.firstChild;

	while (child) {
		if (child.nodeType === 1 && child.nodeName !== 'BR' &&
				!isIgnored(child)) {
			list.push(child);
		}

		child = child.nextSibling;
	}

	return list;
}

/**
 * @param {HTMLElement} el
 * @return {string}
 */
function markerKind(el) {
	var raw = el.getAttribute('data-sceditor-marker') || '';
	var match = KIND_RE.exec(raw);
	var name;

	if (!match) {
		return '';
	}

	name = match[1].toLowerCase();

	if (name === 'q' || name === 'a' ||
			name === 'question' || name === 'answer') {
		return 'faq';
	}

	if (name === 'stat') {
		return 'stats';
	}

	return name;
}

/**
 * image, gallery, blog, fa or img when the paragraph is only that.
 * An empty string leaves the ordinary "p" label.
 *
 * @param {HTMLElement} el
 * @return {string}
 */
function blockKind(el) {
	var els;
	var kind;
	var next;
	var i;

	if (plainText(el)) {
		return '';
	}

	els = elementChildren(el);

	if (!els.length) {
		return '';
	}

	if (els.length === 1 && els[0].nodeName === 'IMG') {
		return 'img';
	}

	kind = '';

	for (i = 0; i < els.length; i++) {
		next = markerKind(els[i]);

		if (!next) {
			return '';
		}

		if (!kind) {
			kind = next;
		} else if (kind !== next) {
			return '';
		}
	}

	return kind;
}

/**
 * True when the text node is empty or holds only caret spaces.
 *
 * @param {Node} node
 * @return {boolean}
 */
function isCaretSlot(node) {
	return !!(node && node.nodeType === 3 &&
		!String(node.nodeValue || '').replace(/\u200B/g, ''));
}

/**
 * @param {Node} node
 * @param {number} direction
 * @return {HTMLElement|null}
 */
function nearestMarker(node, direction) {
	while (isCaretSlot(node)) {
		node = direction < 0 ? node.previousSibling : node.nextSibling;
	}

	if (node && node.nodeType === 1 && node.classList &&
			node.classList.contains('sceditor-marker')) {
		return node;
	}

	return null;
}

/**
 * Drops caret spaces that sit against a chip.
 *
 * @param {Node} node
 * @param {boolean} trailing
 */
function stripSlotEdge(node, trailing) {
	var value;

	if (!node || node.nodeType !== 3 || !node.nodeValue ||
			node.nodeValue.indexOf('\u200B') === -1) {
		return;
	}

	value = trailing ?
		node.nodeValue.replace(/\u200B+$/, '') :
		node.nodeValue.replace(/^\u200B+/, '');

	if (!value) {
		node.parentNode.removeChild(node);
	} else if (value !== node.nodeValue) {
		node.nodeValue = value;
	}
}

/**
 * Puts a caret space on each side of a chip that has no text there.
 *
 * @param {HTMLElement} root
 */
function ensureCaretSlots(root) {
	var chips = root.querySelectorAll('.sceditor-marker');
	var doc;
	var el;
	var i;

	for (i = 0; i < chips.length; i++) {
		el = chips[i];
		doc = el.ownerDocument;

		if (!el.previousSibling || el.previousSibling.nodeType !== 3) {
			el.parentNode.insertBefore(doc.createTextNode('\u200B'), el);
		}

		if (!el.nextSibling || el.nextSibling.nodeType !== 3) {
			el.parentNode.insertBefore(
				doc.createTextNode('\u200B'),
				el.nextSibling
			);
		}
	}
}

/**
 * @param {Document} doc
 * @param {Object} marker
 * @return {HTMLElement}
 */
function chip(doc, marker) {
	var el = doc.createElement('span');

	el.className = 'sceditor-marker';
	el.setAttribute('contenteditable', 'false');
	el.setAttribute('data-sceditor-marker', marker.source);
	el.textContent = marker.source;

	return el;
}

/**
 * @param {Node} node
 * @param {string} kind
 * @return {HTMLElement|null}
 */
export function structureFrom(node, kind) {
	if (node && node.nodeType !== 1) {
		node = node.parentNode;
	}

	while (node && node.nodeType === 1) {
		if (node.getAttribute('data-sceditor-structure') === kind) {
			return node;
		}

		node = node.parentNode;
	}

	return null;
}

/**
 * @param {Node} node
 * @return {HTMLElement|null}
 */
export function structureAt(node) {
	return structureFrom(node, 'faq') || structureFrom(node, 'stats');
}

/**
 * @param {HTMLElement} box
 * @return {number}
 */
export function statCount(box) {
	var chips = box.querySelectorAll('.sceditor-marker');
	var count = 0;
	var i;

	for (i = 0; i < chips.length; i++) {
		if (/^\[stat\s/i.test(markerSource(chips[i]))) {
			count++;
		}
	}

	return count;
}

/**
 * @param {HTMLElement} box
 * @param {string} html
 */
export function appendBeforeClose(box, html) {
	var holder = box.ownerDocument.createElement('div');
	var close = box.lastElementChild;

	holder.innerHTML = html;

	while (holder.firstChild) {
		box.insertBefore(holder.firstChild, close);
	}
}

/**
 * @param {HTMLElement} box
 * @param {string} source
 */
export function focusWritable(box, source) {
	var chips = box.querySelectorAll('.sceditor-marker');
	var doc = box.ownerDocument;
	var chip = null;
	var slot;
	var range;
	var selection;
	var i;

	for (i = chips.length - 1; i >= 0; i--) {
		if (markerSource(chips[i]) === source) {
			chip = chips[i];
			break;
		}
	}

	if (!chip) {
		return;
	}

	slot = chip.nextSibling;

	if (!slot || slot.nodeType !== 3) {
		slot = doc.createTextNode('\u200B');
		chip.parentNode.insertBefore(slot, chip.nextSibling);
	}

	if (doc.defaultView && doc.defaultView.focus) {
		doc.defaultView.focus();
	}

	range = doc.createRange();
	range.setStart(slot, slot.nodeValue.length);
	range.collapse(true);
	selection = doc.defaultView.getSelection();
	selection.removeAllRanges();
	selection.addRange(range);
}

/**
 * Keeps the caret inside a question, answer or stat line.
 *
 * @param {HTMLElement} root
 */
export function placeItemCaret(root) {
	var doc;
	var selection;
	var node;
	var paragraph;
	var chips;
	var open;
	var close;
	var slot;
	var range;

	if (!root) {
		return;
	}

	doc = root.ownerDocument;
	selection = doc.defaultView && doc.defaultView.getSelection ?
		doc.defaultView.getSelection() :
		null;

	if (!selection || !selection.rangeCount) {
		return;
	}

	node = selection.anchorNode;
	paragraph = node && node.nodeType === 1 ? node : node && node.parentNode;

	while (paragraph && paragraph.nodeName !== 'P') {
		paragraph = paragraph.parentNode;
	}

	if (!paragraph || !structureFrom(paragraph, 'faq') &&
			!structureFrom(paragraph, 'stats')) {
		return;
	}

	chips = paragraph.querySelectorAll('.sceditor-marker');

	if (chips.length < 2) {
		return;
	}

	open = chips[0];
	close = chips[chips.length - 1];

	if (!isItemOpen(markerSource(open)) || !isItemClose(markerSource(close))) {
		return;
	}

	if (!selection.isCollapsed ||
			adjacentMarker(selection.getRangeAt(0), -1) === close ||
			adjacentMarker(selection.getRangeAt(0), 1) === open ||
			caretInsideItem(selection.anchorNode, open, close)) {
		return;
	}

	slot = close.previousSibling;

	if (!slot || slot.nodeType !== 3) {
		slot = doc.createTextNode('\u200B');
		close.parentNode.insertBefore(slot, close);
	}

	range = doc.createRange();
	range.setStart(slot, slot.nodeValue.length);
	range.collapse(true);
	selection.removeAllRanges();
	selection.addRange(range);
}

/**
 * @param {string} html
 * @param {Object<string, boolean>} kinds
 * @return {string}
 */
function renderPreviewBlocks(html, kinds) {
	if (kinds.faq) {
		html = replaceClosedBlocks(html, 'faq', renderFaqPreview);
	}

	if (kinds.stats) {
		html = replaceClosedBlocks(html, 'stats', renderStatsPreview);
	}

	return html;
}

/**
 * @param {string} html
 * @param {string} name
 * @param {function(string): string} render
 * @return {string}
 */
function replaceClosedBlocks(html, name, render) {
	var open = new RegExp('\\[\\s*' + name + '\\s*\\]', 'i');
	var close = new RegExp('\\[\\s*\\/\\s*' + name + '\\s*\\]', 'i');
	var out = '';
	var index = 0;
	var slice;
	var opened;
	var closed;
	var start;
	var end;
	var span;
	var innerFrom;

	while (index < html.length) {
		slice = html.slice(index);
		opened = open.exec(slice);

		if (!opened) {
			out += slice;
			break;
		}

		start = index + opened.index;

		if (insideRaw(html, start)) {
			out += html.slice(index, start + opened[0].length);
			index = start + opened[0].length;
			continue;
		}

		closed = close.exec(html.slice(start + opened[0].length));

		if (!closed) {
			out += html.slice(index);
			break;
		}

		innerFrom = start + opened[0].length;
		end = innerFrom + closed.index + closed[0].length;
		span = expandParagraphSpan(html, start, end);
		out += html.slice(index, span[0]);
		out += render(html.slice(innerFrom, innerFrom + closed.index));
		index = span[1];
	}

	return out;
}

/**
 * @param {string} html
 * @param {number} index
 * @return {boolean}
 */
function insideRaw(html, index) {
	var depth = 0;
	var i = 0;
	var end;

	while (i < index) {
		if (html.charAt(i) !== '<') {
			i++;
			continue;
		}

		end = html.indexOf('>', i + 1);

		if (end === -1 || end >= index) {
			break;
		}

		depth = rawDepth(depth, html.slice(i, end + 1));
		i = end + 1;
	}

	return depth > 0;
}

/**
 * @param {string} html
 * @param {number} start
 * @param {number} end
 * @return {Array<number>}
 */
function expandParagraphSpan(html, start, end) {
	var lead = html.slice(0, start).match(/<p\b[^>]*>\s*$/i);
	var tail = html.slice(end).match(/^\s*<\/p>/i);

	return [
		lead ? start - lead[0].length : start,
		tail ? end + tail[0].length : end
	];
}

/**
 * @param {string} inner
 * @return {string}
 */
function renderFaqPreview(inner) {
	var pairRe = /\[\s*(\/?)\s*(question|answer|q|a)\s*\]/ig;
	var items = '';
	var mode = '';
	var from = 0;
	var question = '';
	var match;
	var kind;
	var closing;
	var chunk;
	var answer;

	while ((match = pairRe.exec(inner))) {
		closing = !!match[1];
		kind = match[2].toLowerCase();
		kind = kind === 'question' ? 'q' : kind;
		kind = kind === 'answer' ? 'a' : kind;

		if (!mode) {
			if (!closing) {
				mode = kind;
				from = match.index + match[0].length;
			}

			continue;
		}

		if (!closing || kind !== mode) {
			continue;
		}

		chunk = inner.slice(from, match.index);

		if (mode === 'q') {
			question = chunk;
		} else if (visibleText(question) && visibleText(chunk)) {
			answer = chunk.replace(/<p>\s*<\/p>/ig, '').trim();
			items += '<details class="sceditor-preview-faq__item">' +
				'<summary class="sceditor-preview-faq__question">' +
				escapeHtml(visibleText(question)) + '</summary>' +
				'<div class="sceditor-preview-faq__answer">' +
				answer + '</div></details>';
			question = '';
		}

		mode = '';
	}

	return items ?
		'<div class="sceditor-preview-faq">' + items + '</div>' : '';
}

/**
 * @param {string} inner
 * @return {string}
 */
function renderStatsPreview(inner) {
	var openRe = /\[\s*stat\s+([^\]]+?)\s*\]/ig;
	var closeRe = /\[\s*\/\s*stat\s*\]/i;
	var items = '';
	var count = 0;
	var match;
	var closed;
	var label;
	var value;

	while (count < 4 && (match = openRe.exec(inner))) {
		closed = closeRe.exec(inner.slice(match.index + match[0].length));

		if (!closed) {
			break;
		}

		value = visibleText(match[1]);
		label = inner.slice(
			match.index + match[0].length,
			match.index + match[0].length + closed.index
		);

		if (value && visibleText(label)) {
			items += '<div class="sceditor-preview-stats__item">' +
				'<p class="sceditor-preview-stats__value">' +
				escapeHtml(value) + '</p>' +
				'<p class="sceditor-preview-stats__label">' +
				label.trim() + '</p></div>';
			count++;
		}

		openRe.lastIndex = match.index + match[0].length +
			closed.index + closed[0].length;
	}

	return items ?
		'<div class="sceditor-preview-stats">' + items + '</div>' : '';
}

/**
 * @param {string} value
 * @return {string}
 */
function visibleText(value) {
	return String(value || '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/&\w+;/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * @param {HTMLElement} root
 */
function groupStructures(root) {
	var kids;
	var i;
	var open;
	var closeAt;
	var j;

	kids = Array.prototype.slice.call(root.children);
	i = 0;

	while (i < kids.length) {
		open = edgeKind(kids[i], false);

		if (!open) {
			i++;
			continue;
		}

		closeAt = -1;

		for (j = i + 1; j < kids.length; j++) {
			if (edgeKind(kids[j], true) === open) {
				closeAt = j;
				break;
			}
		}

		if (closeAt === -1) {
			i++;
			continue;
		}

		wrapChildren(root, kids.slice(i, closeAt + 1), open);
		kids = Array.prototype.slice.call(root.children);
		i++;
	}
}

/**
 * Enter or a broken paste can split a FAQ or stats block across
 * paragraphs. Join that run back into one paragraph before the
 * editor rebuilds the rows.
 *
 * @param {HTMLElement} root
 */
function joinOpenBlocks(root) {
	var kids;
	var i;
	var kind;
	var closeAt;
	var j;

	kids = Array.prototype.slice.call(root.children);
	i = 0;

	while (i < kids.length) {
		kind = openBlockKind(kids[i]);

		if (!kind || (
			!kids[i].getAttribute('data-sceditor-structure') &&
			closedBlockKind(kids[i]) === kind
		)) {
			i++;
			continue;
		}

		closeAt = -1;

		for (j = i; j < kids.length; j++) {
			if (j > i && !canJoinNode(kids[j], kind)) {
				break;
			}

			if (containsClose(kids[j], kind)) {
				closeAt = j;
				break;
			}
		}

		if (closeAt === -1 || closeAt === i) {
			i++;
			continue;
		}

		mergeBlockRun(root, kids.slice(i, closeAt + 1));
		kids = Array.prototype.slice.call(root.children);
	}
}

/**
 * @param {HTMLElement} el
 * @return {string}
 */
function openBlockKind(el) {
	var kind;

	if (!el || !el.getAttribute) {
		return '';
	}

	kind = el.getAttribute('data-sceditor-structure');

	if (kind) {
		return containsClose(el, kind) ? '' : kind;
	}

	return looseBlockKind(el);
}

/**
 * @param {HTMLElement} el
 * @param {string} kind
 * @return {boolean}
 */
function canJoinNode(el, kind) {
	if (!el || isHeading(el)) {
		return false;
	}

	if (el.nodeName === 'P') {
		return true;
	}

	return el.getAttribute('data-sceditor-structure') === kind;
}

/**
 * @param {HTMLElement} el
 * @return {string}
 */
function looseBlockKind(el) {
	var chips;
	var i;
	var source;

	if (!el || el.getAttribute('data-sceditor-structure')) {
		return '';
	}

	chips = el.querySelectorAll('.sceditor-marker');

	for (i = 0; i < chips.length; i++) {
		source = markerSource(chips[i]);

		if (/^\[\s*faq\s*\]/i.test(source)) {
			return 'faq';
		}

		if (/^\[\s*stats\s*\]/i.test(source)) {
			return 'stats';
		}
	}

	return '';
}

/**
 * @param {HTMLElement} el
 * @param {string} kind
 * @return {boolean}
 */
function containsClose(el, kind) {
	var chips;
	var i;
	var source;
	var close = kind === 'faq' ?
		/^\[\s*\/\s*faq\s*\]/i :
		/^\[\s*\/\s*stats\s*\]/i;

	if (!el || !el.querySelectorAll) {
		return false;
	}

	chips = el.querySelectorAll('.sceditor-marker');

	for (i = 0; i < chips.length; i++) {
		source = markerSource(chips[i]);

		if (close.test(source)) {
			return true;
		}
	}

	return false;
}

/**
 * @param {HTMLElement} el
 * @return {boolean}
 */
function isHeading(el) {
	return !!(el && /^H[2-5]$/.test(el.nodeName));
}

/**
 * @param {HTMLElement} root
 * @param {Array<HTMLElement>} nodes
 */
function mergeBlockRun(root, nodes) {
	var paragraph = root.ownerDocument.createElement('p');
	var i;

	root.insertBefore(paragraph, nodes[0]);

	for (i = 0; i < nodes.length; i++) {
		appendFlattened(paragraph, nodes[i]);

		if (nodes[i].parentNode) {
			nodes[i].parentNode.removeChild(nodes[i]);
		}
	}
}

/**
 * @param {HTMLElement} target
 * @param {Node} node
 */
function appendFlattened(target, node) {
	if (node.nodeType === 1 && node.nodeName === 'P') {
		while (node.firstChild) {
			target.appendChild(node.firstChild);
		}

		return;
	}

	if (node.nodeType === 1 && node.querySelector &&
			node.querySelector('p')) {
		while (node.firstChild) {
			appendFlattened(target, node.firstChild);
		}

		return;
	}

	target.appendChild(node);
}

/**
 * A saved FAQ or stats block is one paragraph. The editor splits it
 * back into rows so each question, answer or number can be edited.
 *
 * @param {HTMLElement} root
 */
function splitClosedBlocks(root) {
	var kids;
	var i;
	var kind;

	kids = Array.prototype.slice.call(root.children);

	for (i = 0; i < kids.length; i++) {
		kind = closedBlockKind(kids[i]);

		if (kind) {
			splitBlock(root, kids[i], kind);
		}
	}
}

/**
 * @param {HTMLElement} el
 * @return {string}
 */
function closedBlockKind(el) {
	var chips;
	var first;
	var last;

	if (!el || (el.nodeName !== 'P' && el.nodeName !== 'DIV')) {
		return '';
	}

	if (el.getAttribute('data-sceditor-structure')) {
		return '';
	}

	chips = el.querySelectorAll('.sceditor-marker');

	if (chips.length < 2) {
		return '';
	}

	first = markerSource(chips[0]);
	last = markerSource(chips[chips.length - 1]);

	if (/^\[\s*faq\s*\]/i.test(first) &&
			/^\[\s*\/\s*faq\s*\]/i.test(last) &&
			blockOwnsChips(el, chips[0], chips[chips.length - 1])) {
		return 'faq';
	}

	if (/^\[\s*stats\s*\]/i.test(first) &&
			/^\[\s*\/\s*stats\s*\]/i.test(last) &&
			blockOwnsChips(el, chips[0], chips[chips.length - 1])) {
		return 'stats';
	}

	return '';
}

/**
 * @param {HTMLElement} el
 * @param {HTMLElement} open
 * @param {HTMLElement} close
 * @return {boolean}
 */
function blockOwnsChips(el, open, close) {
	var range = el.ownerDocument.createRange();
	var before;
	var after;

	range.setStart(el, 0);
	range.setEndBefore(open);
	before = range.toString().replace(/\u200B/g, '').replace(/\s+/g, '');
	range.setStartAfter(close);
	range.setEnd(el, el.childNodes.length);
	after = range.toString().replace(/\u200B/g, '').replace(/\s+/g, '');

	return !before && !after;
}

/**
 * @param {HTMLElement} root
 * @param {HTMLElement} el
 * @param {string} kind
 */
function splitBlock(root, el, kind) {
	var doc = root.ownerDocument;
	var box = doc.createElement('div');
	var nodes = Array.prototype.slice.call(el.childNodes);
	var i = 0;
	var row = null;
	var node;
	var open;

	box.className = 'sceditor-structure sceditor-structure-' + kind;
	box.setAttribute('data-sceditor-structure', kind);

	function pushRow() {
		if (row && rowHasContent(row)) {
			box.appendChild(row);
		}

		row = null;
	}

	while (i < nodes.length) {
		node = nodes[i];

		if (isRowGap(node)) {
			i++;
			continue;
		}

		if (isMarkerChip(node) && isEdgeSource(markerSource(node))) {
			row = doc.createElement('p');
			row.appendChild(node);
			pushRow();
			i++;
			continue;
		}

		open = isMarkerChip(node) ?
			itemOpenName(markerSource(node)) :
			'';

		if (open) {
			row = doc.createElement('p');
			row.appendChild(node);
			i++;

			while (i < nodes.length) {
				node = nodes[i];

				if (isSpaceGap(node)) {
					i++;
					continue;
				}

				row.appendChild(node);
				i++;

				if (isMarkerChip(node) &&
						itemCloseName(markerSource(node)) === open) {
					break;
				}
			}

			pushRow();
			continue;
		}

		if (!row) {
			row = doc.createElement('p');
		}

		row.appendChild(node);
		i++;
	}

	pushRow();

	if (box.children.length) {
		box.children[0].classList.add('sceditor-structure-edge');
		box.children[box.children.length - 1]
			.classList.add('sceditor-structure-edge');
	}

	root.insertBefore(box, el);
	root.removeChild(el);
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isMarkerChip(node) {
	return !!(node && node.nodeType === 1 &&
		node.classList &&
		node.classList.contains('sceditor-marker'));
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isRowGap(node) {
	if (node && node.nodeType === 1 && node.nodeName === 'BR') {
		return true;
	}

	return isSpaceGap(node);
}

/**
 * @param {Node} node
 * @return {boolean}
 */
function isSpaceGap(node) {
	return !!(node && node.nodeType === 3 &&
		!String(node.nodeValue || '')
			.replace(/\u200B/g, '')
			.replace(/\s+/g, ''));
}

/**
 * @param {HTMLElement} row
 * @return {boolean}
 */
function rowHasContent(row) {
	return !!(row.querySelector('.sceditor-marker') ||
		plainText(row) ||
		row.querySelector('img,br,strong,em,a,span'));
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isEdgeSource(source) {
	return /^\[\s*\/?\s*(faq|stats)\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {string}
 */
function itemOpenName(source) {
	var match = /^\[\s*(question|answer|q|a|stat)\b/i.exec(source);

	return match ? pairName(match[1]) : '';
}

/**
 * @param {string} source
 * @return {string}
 */
function itemCloseName(source) {
	var match = /^\[\s*\/\s*(question|answer|q|a|stat)\b/i.exec(source);

	return match ? pairName(match[1]) : '';
}

/**
 * @param {string} name
 * @return {string}
 */
function pairName(name) {
	name = name.toLowerCase();

	if (name === 'question') {
		return 'q';
	}

	if (name === 'answer') {
		return 'a';
	}

	return name;
}

/**
 * @param {HTMLElement} el
 * @param {boolean} closing
 * @return {string}
 */
function edgeKind(el, closing) {
	var source;

	if (!onlyChip(el)) {
		return '';
	}

	source = markerSource(onlyChip(el));

	if (closing) {
		if (/^\[\s*\/\s*faq\s*\]/i.test(source)) {
			return 'faq';
		}

		if (/^\[\s*\/\s*stats\s*\]/i.test(source)) {
			return 'stats';
		}

		return '';
	}

	if (/^\[\s*faq\s*\]/i.test(source)) {
		return 'faq';
	}

	if (/^\[\s*stats\s*\]/i.test(source)) {
		return 'stats';
	}

	return '';
}

/**
 * @param {HTMLElement} el
 * @return {HTMLElement|null}
 */
function onlyChip(el) {
	var chips;

	if (!el || el.nodeName !== 'P' || plainText(el)) {
		return null;
	}

	chips = el.querySelectorAll('.sceditor-marker');

	return chips.length === 1 ? chips[0] : null;
}

/**
 * @param {HTMLElement} root
 * @param {Array<HTMLElement>} nodes
 * @param {string} kind
 */
function wrapChildren(root, nodes, kind) {
	var box = root.ownerDocument.createElement('div');
	var i;

	box.className = 'sceditor-structure sceditor-structure-' + kind;
	box.setAttribute('data-sceditor-structure', kind);
	root.insertBefore(box, nodes[0]);
	nodes[0].classList.add('sceditor-structure-edge');
	nodes[nodes.length - 1].classList.add('sceditor-structure-edge');

	for (i = 0; i < nodes.length; i++) {
		box.appendChild(nodes[i]);
	}
}

/**
 * @param {HTMLElement} root
 */
function collapseStructures(root) {
	var boxes = root.querySelectorAll('.sceditor-structure');
	var box;
	var paragraph;
	var row;
	var i;

	for (i = boxes.length - 1; i >= 0; i--) {
		box = boxes[i];
		paragraph = root.ownerDocument.createElement('p');
		row = box.firstElementChild;

		while (row) {
			while (row.firstChild) {
				paragraph.appendChild(row.firstChild);
			}

			row = row.nextElementSibling;
		}

		box.parentNode.replaceChild(paragraph, box);
	}
}

/**
 * @param {HTMLElement} root
 */
function stripEmptyStructures(root) {
	var boxes = root.querySelectorAll('.sceditor-structure');
	var i;

	stripEmptyPairs(root);
	stripEmptyStats(root);

	for (i = boxes.length - 1; i >= 0; i--) {
		if (!structureHasContent(boxes[i])) {
			boxes[i].parentNode.removeChild(boxes[i]);
		}
	}
}

/**
 * @param {HTMLElement} root
 */
function stripEmptyPairs(root) {
	var chips;
	var i;
	var qClose;
	var aOpen;
	var aClose;

	chips = Array.prototype.slice.call(
		root.querySelectorAll('.sceditor-marker')
	);
	i = 0;

	while (i < chips.length) {
		if (!isQuestionOpen(markerSource(chips[i]))) {
			i++;
			continue;
		}

		qClose = nextChip(chips, i + 1, isQuestionClose);
		aOpen = qClose === -1 ? -1 : nextChip(chips, qClose + 1, isAnswerOpen);
		aClose = aOpen === -1 ? -1 : nextChip(chips, aOpen + 1, isAnswerClose);

		if (aClose === -1 ||
				followingText(chips[i], chips[qClose]) ||
				followingText(chips[aOpen], chips[aClose])) {
			i++;
			continue;
		}

		dropPair(chips[i], chips[aClose]);
		chips = Array.prototype.slice.call(
			root.querySelectorAll('.sceditor-marker')
		);
		i = 0;
	}
}

/**
 * @param {HTMLElement} root
 */
function stripEmptyStats(root) {
	var chips;
	var i;
	var closeAt;

	chips = Array.prototype.slice.call(
		root.querySelectorAll('.sceditor-marker')
	);
	i = 0;

	while (i < chips.length) {
		if (!isStatOpen(markerSource(chips[i]))) {
			i++;
			continue;
		}

		closeAt = nextChip(chips, i + 1, isStatClose);

		if (closeAt === -1 || followingText(chips[i], chips[closeAt])) {
			i++;
			continue;
		}

		dropPair(chips[i], chips[closeAt]);
		chips = Array.prototype.slice.call(
			root.querySelectorAll('.sceditor-marker')
		);
		i = 0;
	}
}

/**
 * @param {Array<HTMLElement>} chips
 * @param {number} from
 * @param {function(string): boolean} test
 * @return {number}
 */
function nextChip(chips, from, test) {
	var i;

	for (i = from; i < chips.length; i++) {
		if (test(markerSource(chips[i]))) {
			return i;
		}
	}

	return -1;
}

/**
 * @param {HTMLElement} start
 * @param {HTMLElement} end
 * @return {string}
 */
function followingText(start, end) {
	var range;

	if (!start || !end || !start.ownerDocument) {
		return '';
	}

	range = start.ownerDocument.createRange();
	range.setStartAfter(start);
	range.setEndBefore(end);

	return String(range.toString() || '')
		.replace(/\u200B/g, '')
		.replace(/\s+/g, '');
}

/**
 * @param {HTMLElement} start
 * @param {HTMLElement} end
 */
function dropPair(start, end) {
	var startBlock = start.parentNode;
	var endBlock = end.parentNode;
	var node;
	var drop;
	var i;

	if (startBlock === endBlock) {
		drop = [];
		node = start;

		while (node) {
			drop.push(node);

			if (node === end) {
				break;
			}

			node = node.nextSibling;
		}

		for (i = drop.length - 1; i >= 0; i--) {
			startBlock.removeChild(drop[i]);
		}

		pruneEmpty(startBlock);
		return;
	}

	drop = [];
	node = startBlock;

	while (node) {
		drop.push(node);

		if (node === endBlock) {
			break;
		}

		node = node.nextSibling;
	}

	for (i = drop.length - 1; i >= 0; i--) {
		drop[i].parentNode.removeChild(drop[i]);
	}
}

/**
 * @param {HTMLElement} el
 */
function pruneEmpty(el) {
	if (el && el.parentNode && !plainText(el) &&
			!el.querySelector('.sceditor-marker')) {
		el.parentNode.removeChild(el);
	}
}

/**
 * @param {HTMLElement} box
 * @return {boolean}
 */
function structureHasContent(box) {
	var chips = box.querySelectorAll('.sceditor-marker');
	var i;
	var source;

	if (plainText(box)) {
		return true;
	}

	for (i = 0; i < chips.length; i++) {
		source = markerSource(chips[i]);

		if (!/^\[\s*\/?\s*(faq|stats)\s*\]/i.test(source)) {
			return true;
		}
	}

	return false;
}

/**
 * @param {HTMLElement} el
 * @return {string}
 */
function markerSource(el) {
	return el.getAttribute('data-sceditor-marker') || '';
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isQuestionOpen(source) {
	return /^\[\s*(q|question)\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isQuestionClose(source) {
	return /^\[\s*\/\s*(q|question)\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isAnswerOpen(source) {
	return /^\[\s*(a|answer)\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isAnswerClose(source) {
	return /^\[\s*\/\s*(a|answer)\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isStatOpen(source) {
	return /^\[\s*stat\s+/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isStatClose(source) {
	return /^\[\s*\/\s*stat\s*\]/i.test(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isItemOpen(source) {
	return isQuestionOpen(source) || isAnswerOpen(source) ||
		isStatOpen(source);
}

/**
 * @param {string} source
 * @return {boolean}
 */
function isItemClose(source) {
	return isQuestionClose(source) || isAnswerClose(source) ||
		isStatClose(source);
}

/**
 * @param {Node} node
 * @param {HTMLElement} open
 * @param {HTMLElement} close
 * @return {boolean}
 */
function caretInsideItem(node, open, close) {
	var current = node;

	if (!node) {
		return false;
	}

	if (node === open || node === close) {
		return false;
	}

	while (current && current !== open.parentNode) {
		if (current === open || current === close) {
			return false;
		}

		current = current.parentNode;
	}

	current = open.nextSibling;

	while (current && current !== close) {
		if (current === node ||
				(current.nodeType === 1 && current.contains(node))) {
			return true;
		}

		current = current.nextSibling;
	}

	return node === close.previousSibling;
}

/**
 * @param {Object<string, boolean>} kinds
 * @return {boolean}
 */
function hasEnabled(kinds) {
	return !!(kinds && (
		kinds.image || kinds.gallery || kinds.fa || kinds.blog ||
		kinds.product || kinds.faq || kinds.stats
	));
}

/**
 * @param {string} text
 * @return {string}
 */
function escapeHtml(text) {
	return String(text)
		.replace(/&/g, '&amp;')
		.replace(/</g, '&lt;')
		.replace(/>/g, '&gt;');
}
export function visibleStatValue(value) {
	return String(value || '')
		.replace(/[<>]/g, '')
		.replace(/[[\]]/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}


function notifyItemChange(el, type) {
	el.dispatchEvent(new InputEvent('input', {
		bubbles: true, inputType: type
	}));
}

export function itemControls(body, editor) {
	var rows = body.querySelectorAll('[data-sceditor-structure] > p');
	var i;
	var open;
	var close;
	var button;
	var stat;

	for (i = 0; i < rows.length; i++) {
		open = rows[i].firstElementChild;
		close = rows[i].lastElementChild;
		if (!open || !close || close.querySelector('.sceditor-remove-item')) {
			continue;
		}
		stat = isStatOpen(markerSource(open));
		if (stat && isStatClose(markerSource(close))) {
			open.title = editor._('Edit value') + ' (F2)';
		} else if (!isQuestionOpen(markerSource(open)) ||
				!isQuestionClose(markerSource(close))) {
			continue;
		}
		button = body.ownerDocument.createElement('button');
		button.type = 'button';
		button.className = 'sceditor-remove-item';
		button.title = (stat ? editor._('Delete statistic') :
			editor._('Delete question and answer')) + ' (Alt+Delete)';
		button.setAttribute('aria-label', button.title);
		close.appendChild(button);
	}
}

function itemRow(node) {
	var el = node && (node.nodeType === 1 ? node : node.parentNode);

	return el && el.closest && el.closest('[data-sceditor-structure] > p');
}

function emptyItemRow(row) {
	return !plainText(row) && !row.querySelector('img, video, audio, iframe') &&
		row.querySelectorAll('.sceditor-marker').length === 2 &&
		isItemClose(markerSource(row.lastElementChild));
}

export function removeItem(node, onlyEmpty) {
	var row = itemRow(node);
	var last = row;

	if (starts(row, isAnswerOpen)) {
		row = row.previousElementSibling;
	}
	if (starts(row, isQuestionOpen)) {
		last = row.nextElementSibling;
		if (!starts(last, isAnswerOpen)) {
			return false;
		}
	} else if (!starts(row, isStatOpen)) {
		return false;
	}

	if (onlyEmpty && (!emptyItemRow(row) ||
			(last !== row && !emptyItemRow(last)))) {
		return false;
	}

	return removeRows(row, last);
}

function starts(p, test) {
	return p && p.firstElementChild &&
		test(markerSource(p.firstElementChild));
}

function removeRows(row, last) {
	var box = row.parentNode;
	var doc = box.ownerDocument;
	var next = last.nextElementSibling;
	var prev = row.previousElementSibling;
	var target = starts(next, isItemOpen) ? next :
		(starts(prev, isItemOpen) ? prev : null);
	var slot;

	while (row !== last) {
		row = row.nextElementSibling;
		row.previousElementSibling.remove();
	}
	last.remove();
	if (target) {
		slot = target.firstElementChild.nextSibling;
	} else if (box.children.length === 2 &&
			edgeKind(box.firstElementChild, false) &&
			edgeKind(box.lastElementChild, true)) {
		slot = doc.createElement('p');
		slot.appendChild(doc.createElement('br'));
		box.parentNode.replaceChild(slot, box);
	} else {
		slot = box;
	}
	doc.body.focus();
	doc.getSelection().collapse(slot, 0);
	notifyItemChange(doc.body, 'deleteContentForward');
	return true;
}

export function editStat(node, label, direction) {
	var row = itemRow(node);
	var el = row && row.firstElementChild;
	var match = el && STAT_OPEN_RE.exec(markerSource(el));
	var input;
	var done = false;

	if (!match || el.querySelector('input')) {
		return false;
	}
	input = el.ownerDocument.createElement('input');
	input.className = 'sceditor-stat-value';
	input.setAttribute('aria-label', label);
	input.value = match[1];
	input.size = Math.min(20, Math.max(5, input.value.length + 1));

	function finish(cancel, focus, left) {
		var value = visibleStatValue(input.value);
		var changed = !cancel && value && value !== match[1];

		if (done) {
			return;
		}
		done = true;
		if (changed) {
			el.setAttribute('data-sceditor-marker', '[stat ' + value + ']');
		}
		el.textContent = markerSource(el);
		if (focus) {
			el.ownerDocument.body.focus();
			el.ownerDocument.getSelection().collapse(
				left ? el.previousSibling : el.nextSibling, 0
			);
		}
		if (changed) {
			notifyItemChange(el, 'insertReplacementText');
		}
	}

	('beforeinput input keypress keyup paste cut copy mouseup click ' +
		'compositionstart compositionend').split(' ').forEach(function (name) {
		input.addEventListener(name, function (e) {
			e.stopPropagation();
		});
	});
	input.addEventListener('keydown', function (e) {
		var left = e.key === 'ArrowLeft';
		var boundary = left ? 0 : input.value.length;
		var exit = (left || e.key === 'ArrowRight') && !e.shiftKey &&
			!e.ctrlKey && !e.altKey && !e.metaKey &&
			input.selectionStart === boundary &&
			input.selectionEnd === boundary;

		e.stopPropagation();
		if (!e.isComposing && (exit || /^(Enter|Tab|Escape)$/.test(e.key))) {
			e.preventDefault();
			finish(e.key === 'Escape', true, left);
		}
	});
	input.addEventListener('blur', function () {
		finish(false, false);
	});
	el.textContent = '[stat ';
	el.appendChild(input);
	el.appendChild(el.ownerDocument.createTextNode(']'));
	input.focus();
	if (direction) {
		input.setSelectionRange(direction > 0 ? 0 : input.value.length,
			direction > 0 ? 0 : input.value.length);
	} else {
		input.select();
	}
	return true;
}

// Accept only complete rows, including their visible opening and closing
// chips. The outer FAQ/stats markers are hidden and cannot be dragged over.
function removeSelection(range) {
	var doc = range.startContainer.ownerDocument;
	var boxes = doc.querySelectorAll('[data-sceditor-structure]');
	var rows;
	var box;
	var first;
	var last;
	var open;
	var close;
	var i;
	var j;
	var exact;

	for (i = 0; i < boxes.length; i++) {
		box = boxes[i];
		if (!range.intersectsNode(box)) {
			continue;
		}
		exact = doc.createRange();
		exact.selectNode(box);
		if (!box.contains(range.commonAncestorContainer) &&
				(range.compareBoundaryPoints(0, exact) !== 0 ||
				range.compareBoundaryPoints(2, exact) !== 0)) {
			continue;
		}
		rows = box.children;
		for (j = 1; j < rows.length - 1; j++) {
			if (!range.intersectsNode(rows[j])) {
				continue;
			}
			open = rows[j].firstElementChild;
			close = rows[j].lastElementChild;
			if (!open || !close || !open.firstChild || !close.firstChild ||
					range.comparePoint(open.firstChild, 0) !== 0 ||
					range.comparePoint(close.firstChild,
						close.firstChild.length) !== 0) {
				return false;
			}
			first = first || rows[j];
			last = rows[j];
		}
		if (!first || !isItemOpen(markerSource(first.firstElementChild)) ||
				isAnswerOpen(markerSource(first.firstElementChild)) ||
				isQuestionClose(markerSource(last.lastElementChild))) {
			return false;
		}
		return removeRows(first, last);
	}
	return false;
}

export function itemShortcut(e, selection, editor) {
	var node;
	var direction;
	var el;
	var slot;
	var range;

	if (!selection || !selection.rangeCount || e.ctrlKey || e.metaKey ||
			e.isComposing) {
		return false;
	}
	range = selection.getRangeAt(0);
	if (!range.collapsed) {
		return !e.altKey && !e.shiftKey &&
			(e.key === 'Backspace' || e.key === 'Delete') &&
			removeSelection(range);
	}
	node = selection.anchorNode;
	if (!structureAt(node)) {
		return false;
	}
	if (e.altKey) {
		return e.key === 'Delete' && removeItem(node);
	}
	if (e.key === 'Backspace' && !e.shiftKey) {
		el = adjacentMarker(range, -1);
		return !!(el && isItemClose(markerSource(el)) &&
			removeItem(el, true));
	}
	if (e.key === 'F2' || (e.shiftKey && e.key === 'Tab')) {
		return editStat(node, editor._('Edit value'));
	}
	if (!e.shiftKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
		direction = e.key === 'ArrowLeft' ? -1 : 1;
		el = adjacentMarker(range, direction);
		if (el && isStatOpen(markerSource(el))) {
			return editStat(node, editor._('Edit value'), direction);
		}
		if (direction < 0 && el && isItemClose(markerSource(el))) {
			slot = el.previousSibling;
			selection.collapse(slot, slot.length);
			return true;
		}
	}
	return false;
}

// A partial selection may change text but must never take half a pair.
export function cutsStructure(range) {
	var boxes;
	var i;
	var chips;
	var j;
	var whole;

	if (!range || range.collapsed) {
		return !!(range && structureAt(range.startContainer) &&
			outsideItem(range));
	}
	boxes = range.startContainer.ownerDocument
		.querySelectorAll('[data-sceditor-structure]');
	for (i = 0; i < boxes.length; i++) {
		if (!range.intersectsNode(boxes[i])) {
			continue;
		}
		whole = boxes[i].ownerDocument.createRange();
		whole.selectNode(boxes[i]);
		if (range.compareBoundaryPoints(0, whole) <= 0 &&
				range.compareBoundaryPoints(2, whole) >= 0) {
			continue;
		}
		chips = boxes[i].querySelectorAll('.sceditor-marker');
		for (j = 0; j < chips.length; j++) {
			if (range.intersectsNode(chips[j]) &&
					isBoundary(chips[j])) {
				return true;
			}
		}
	}
	return false;
}

function isBoundary(el) {
	var source = markerSource(el);

	return isItemOpen(source) || isItemClose(source) || isEdgeSource(source);
}

function outsideItem(range) {
	var before = adjacentMarker(range, -1);
	var after = adjacentMarker(range, 1);

	return (before && isItemClose(markerSource(before))) ||
		(after && isItemOpen(markerSource(after)));
}

export function structureKey(selection, which) {
	var range = selection.getRangeAt(0);
	var right = which === 39;
	var direction = which === 8 ? -1 : 1;
	var el;
	var slot;

	if (!range.collapsed) {
		return !right && cutsStructure(range);
	}
	el = adjacentMarker(range, direction);
	if (!right && outsideItem(range)) {
		return true;
	}
	if (!el || !structureAt(el) || !isBoundary(el)) {
		return false;
	}
	if (right) {
		if (!isItemClose(markerSource(el))) {
			return false;
		}
		slot = el.nextSibling;
		if (isCaretSlot(slot)) {
			selection.collapse(slot, slot.length);
		} else {
			range.setStartAfter(el);
			range.collapse(true);
		}
	}
	return true;
}

export function enterItem(range) {
	var box = structureAt(range.startContainer);
	var node = range.startContainer;
	var row = node.nodeType === 1 ? node : node.parentNode;
	var close;
	var next;
	var first;
	var stats;

	if (!box || !range.collapsed) {
		return;
	}
	row = row.closest('p');
	if (!row || row.parentNode !== box) {
		return;
	}
	close = row.lastElementChild;
	if (!close || !isItemClose(markerSource(close)) ||
			(adjacentMarker(range, -1) !== close &&
			adjacentMarker(range, 1) !== close)) {
		return;
	}
	next = row.nextElementSibling;
	if (isQuestionClose(markerSource(close))) {
		if (next && next.firstElementChild &&
				isAnswerOpen(markerSource(next.firstElementChild))) {
			box.ownerDocument.getSelection().collapse(
				next.firstElementChild.nextSibling, 0
			);
		}
		return;
	}
	stats = isStatClose(markerSource(close));
	if (stats && statCount(box) >= 4) {
		box.ownerDocument.getSelection().collapse(
			close.previousSibling, close.previousSibling.length
		);
		return;
	}
	row.insertAdjacentHTML('afterend', stats ?
		'<p>[stat 0]\u200B[/stat]</p>' :
		'<p>[q]\u200B[/q]</p><p>[a]\u200B[/a]</p>');
	first = row.nextElementSibling;
	notifyItemChange(box, 'insertParagraph');
	focusWritable(first, stats ? '[stat 0]' : '[q]');
}

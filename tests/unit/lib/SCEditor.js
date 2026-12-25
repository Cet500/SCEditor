import SCEditor from 'src/lib/SCEditor.js';
import defaultCommands from 'src/lib/defaultCommands.js';
import defaultOptions from 'src/lib/defaultOptions.js';
import * as utils from 'tests/unit/utils.js';
import rangy from 'rangy';


var $textarea;
var sceditor;
var $fixture = $('#qunit-module-fixture');

var testFormat = function () {
	this.toHtml = function () {
		return '<p><b>test wysiwyg</b></p>';
	};

	this.toSource = function () {
		return '<p><b>test source</b></p>';
	};
};

var reloadEditor = function (config) {
	reloadEditor.isCustomConfig = !!config;

	if (sceditor) {
		sceditor.destroy();
	}

	var textarea = $('<textarea></textarea>')
		.width(400)
		.height(300)
		.val('<p>The quick brown fox jumps over the lazy dog.<br /></p>')
		.get(0);

	$fixture
		.empty()
		.append(textarea);

	sceditor  = new SCEditor(textarea, config || {});
	sceditor.focus();
	$textarea = $(textarea);
};


QUnit.module('lib/SCEditor', {
	before: function () {
		SCEditor.commands       = defaultCommands;
		SCEditor.defaultOptions = defaultOptions;

		SCEditor.formats.test = testFormat;

		defaultOptions.style = '../../src/themes/content/default.css';

		reloadEditor();
	},
	after: function () {
		defaultOptions.style = 'themes/content/default.min.css';

		delete SCEditor.formats.test;

		if (sceditor) {
			sceditor.destroy();
		}
	},
	beforeEach: function () {
		if (reloadEditor.isCustomConfig) {
			reloadEditor();
		}

		sceditor.sourceMode(false);

		sceditor.val('<p>The quick brown fox jumps over ' +
			'the lazy dog.<br /></p>', false);
	}
});

QUnit.test('autofocus', function (assert) {
	reloadEditor({
		autofocus: true,
		autofocusEnd: false
	});

	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var sel    = rangy.getIframeSelection(iframe);

	assert.ok(sel.rangeCount, 'At elast 1 range exists');

	var range  = sel.getRangeAt(0);
	var cursor = body.ownerDocument.createTextNode('|');

	range.insertNode(cursor);

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>|The quick brown fox jumps over the lazy dog.<br /></p>'
	));
});


QUnit.test('autofocusEnd', function (assert) {
	reloadEditor({
		autofocus: true,
		autofocusEnd: true
	});

	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var sel    = rangy.getIframeSelection(iframe);

	assert.ok(sel.rangeCount, 'At elast 1 range exists');

	var range  = sel.getRangeAt(0);
	var cursor = body.ownerDocument.createTextNode('|');

	range.insertNode(cursor);

	var expected = '<p>The quick brown fox jumps ' +
		'over the lazy dog.|<br /></p>';

	assert.nodesEqual(body.firstChild, utils.htmlToNode(expected));
});


QUnit.test('readOnly()', function (assert) {
	var body = sceditor.getBody();

	assert.strictEqual(sceditor.readOnly(), false);
	assert.strictEqual(body.contentEditable, 'true');

	assert.strictEqual(sceditor.readOnly(true), sceditor);
	assert.strictEqual(sceditor.readOnly(), true);
	assert.strictEqual(body.contentEditable, 'false');

	assert.strictEqual(sceditor.readOnly(false), sceditor);
	assert.strictEqual(sceditor.readOnly(), false);
	assert.strictEqual(body.contentEditable, 'true');
});


QUnit.test('rtl()', function (assert) {
	var body = sceditor.getBody();

	assert.strictEqual(sceditor.rtl(), false);

	assert.strictEqual(sceditor.rtl(true), sceditor);
	assert.strictEqual(sceditor.rtl(), true);
	assert.strictEqual(body.dir, 'rtl');

	assert.strictEqual(sceditor.rtl(false), sceditor);
	assert.strictEqual(sceditor.rtl(), false);
	assert.strictEqual(body.dir, 'ltr');
});


QUnit.test('width()', function (assert) {
	var $container = $fixture.children('.sceditor-container');

	assert.close(sceditor.width(), $container.width(), 1);
	assert.equal(sceditor.width('200'), sceditor);

	assert.close(sceditor.width(), $container.width(), 1);
	assert.close($container.width(), 200, 1);
});


QUnit.test('height()', function (assert) {
	var $container = $fixture.children('.sceditor-container');

	assert.close(sceditor.height(), $container.height(), 1);
	assert.equal(sceditor.height('200'), sceditor);

	assert.close(sceditor.height(), $container.height(), 1);
	assert.close($container.height(), 200, 1);
});


QUnit.test('maximize()', function (assert) {
	var $container = $fixture.children('.sceditor-container');

	assert.strictEqual(sceditor.maximize(), false);
	assert.equal(sceditor.maximize(true), sceditor);
	assert.strictEqual(sceditor.maximize(), true);

	assert.close($container.width(), $(window).width(), 1);
	assert.close($container.height(), $(window).height(), 1);

	assert.equal(sceditor.maximize(false), sceditor);
	assert.strictEqual(sceditor.maximize(), false);
});


QUnit.test('destroy()', function (assert) {
	sceditor.destroy();

	assert.equal($fixture.children('.sceditor-container').length, 0);
	assert.ok($textarea.is(':visible'));

	// Call again to make sure no exception is thrown
	sceditor.destroy();
	sceditor.destroy();

	reloadEditor();
});

QUnit.test('destroy() - Unbind updateOriginal', function (assert) {
	var textarea = document.createElement('textarea');
	var submit = document.createElement('input');
	submit.type = 'submit';

	var form = document.createElement('form');
	form.addEventListener('submit', function (e) {
		e.preventDefault();
	});
	form.appendChild(submit);
	form.appendChild(textarea);

	$fixture.append(form);

	var sceditor = new SCEditor(textarea, { format: 'xhtml' });
	sceditor.val('<p>testing</p>');
	var expected = sceditor.val();
	submit.click();

	assert.equal(textarea.value, expected);

	sceditor.val('<p>testing 123</p>');
	sceditor.destroy();
	submit.click();

	assert.equal(textarea.value, expected);
	form.parentNode.removeChild(form);
});


QUnit.test('wysiwygEditorInsertHtml()', function (assert) {
	sceditor.focus();
	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var range  = rangy.createRange(body.ownerDocument);
	var sel    = rangy.getIframeSelection(iframe);

	range.setStart(body.firstChild.firstChild, 10);
	range.setEnd(body.firstChild.firstChild, 10);
	sel.setSingleRange(range);

	sceditor.wysiwygEditorInsertHtml('<b>test</b>');

	// This is the easiest way to make sure the cursor is still in the
	// correct position.
	sceditor.wysiwygEditorInsertHtml('|');

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick <b>test|</b>brown fox ' +
			'jumps over the lazy dog.<br /></p>'
	));
});

QUnit.test('wysiwygEditorInsertHtml() - Start and end', function (assert) {
	var done = assert.async();
	var valueChangedFired = false;
	var nodeChangedFired = false;

	sceditor.bind('valuechanged', function () {
		valueChangedFired = true;
	});

	sceditor.bind('nodechanged', function () {
		nodeChangedFired = true;
	});

	sceditor.focus();
	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var range  = rangy.createRange(body.ownerDocument);
	var sel    = rangy.getIframeSelection(iframe);

	range.setStart(body.firstChild.firstChild, 10);
	range.setEnd(body.firstChild.firstChild, 15);
	sel.setSingleRange(range);

	sceditor.wysiwygEditorInsertHtml('<b>', '</b>');

	// This is the easiest way to make sure the cursor is still in the
	// correct position.
	sceditor.wysiwygEditorInsertHtml('|');

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick <b>brown|</b> fox ' +
			'jumps over the lazy dog.<br /></p>'
	));

	// Use setTimeout to allow event handlers to fire
	setTimeout(function () {
		assert.ok(valueChangedFired, 'valuechanged event should fire after bold formatting');
		assert.ok(nodeChangedFired, 'nodechanged event should fire after bold formatting');
		done();
	}, 50);
});

QUnit.test('Bold formatting via toolbar triggers valuechanged', function (assert) {
	var done = assert.async();
	var valueChangedFired = false;
	var nodeChangedFired = false;

	sceditor.bind('valuechanged', function () {
		valueChangedFired = true;
	});

	sceditor.bind('nodechanged', function () {
		nodeChangedFired = true;
	});

	sceditor.focus();
	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var range  = rangy.createRange(body.ownerDocument);
	var sel    = rangy.getIframeSelection(iframe);

	range.setStart(body.firstChild.firstChild, 10);
	range.setEnd(body.firstChild.firstChild, 15);
	sel.setSingleRange(range);

	sceditor.execCommand('bold');

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick <b>brown</b> fox ' +
			'jumps over the lazy dog.<br /></p>'
	));

	// This is the easiest way to make sure the cursor is still in the
	// correct position.
	sceditor.wysiwygEditorInsertHtml('|');

	// Did it overwrite the selection?
	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick <b>|</b> fox ' +
			'jumps over the lazy dog.<br /></p>'
	));

	// Use setTimeout to allow event handlers to fire
	setTimeout(function () {
		assert.ok(valueChangedFired, 'valuechanged event should fire after bold formatting');
		assert.ok(nodeChangedFired, 'nodechanged event should fire after bold formatting');
		done();
	}, 50);
});


QUnit.test('wysiwygEditorInsertText() - Start and end', function (assert) {
	sceditor.focus();
	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var range  = rangy.createRange(body.ownerDocument);
	var sel    = rangy.getIframeSelection(iframe);

	range.setStart(body.firstChild.firstChild, 10);
	range.setEnd(body.firstChild.firstChild, 10);
	sel.setSingleRange(range);

	sceditor.wysiwygEditorInsertText('<&>test');

	// This is the easiest way to make sure the cursor is still in the
	// correct position.
	sceditor.wysiwygEditorInsertText('|');

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick &lt;&amp;&gt;test|brown fox ' +
			'jumps over the lazy dog.<br /></p>'
	));
});

QUnit.test('wysiwygEditorInsertText() - Start and end', function (assert) {
	var iframe = sceditor.getContentAreaContainer();
	var body   = sceditor.getBody();
	var range  = rangy.createRange(body.ownerDocument);
	var sel    = rangy.getIframeSelection(iframe);

	range.setStart(body.firstChild.firstChild, 10);
	range.setEnd(body.firstChild.firstChild, 15);
	sel.setSingleRange(range);

	sceditor.wysiwygEditorInsertText('<b>', '</b>');

	// This is the easiest way to make sure the cursor is still in the
	// correct position.
	sceditor.wysiwygEditorInsertText('|');

	assert.nodesEqual(body.firstChild, utils.htmlToNode(
		'<p>The quick &lt;b&gt;brown&lt;/b&gt;| fox ' +
			'jumps over the lazy dog.<br /></p>'
	));
});


QUnit.test('wysiwygEditorInsertHtml()', function (assert) {
	var sourceEditor = $('.sceditor-container textarea').get(0);

	sceditor.sourceMode(true);
	sceditor.val('<p>The quick brown fox jumps ' +
		'over the lazy dog.<br /></p>');
	sceditor.sourceEditorCaret({
		start: 13,
		end: 13
	});
	sceditor.sourceEditorInsertText('light-');
	sceditor.sourceEditorInsertText('|');

	assert.htmlEqual(
		sourceEditor.value,
		'<p>The quick light-|brown fox jumps over the lazy dog.<br /></p>'
	);
});

QUnit.test('sourceEditorInsertText() - Start and end', function (assert) {
	sceditor.sourceMode(true);
	sceditor.val('<p>The quick brown fox jumps ' +
		'over the lazy dog.<br /></p>');
	sceditor.sourceEditorCaret({
		start: 13,
		end: 18
	});
	sceditor.sourceEditorInsertText('"', '"');
	sceditor.sourceEditorInsertText('|');

	assert.htmlEqual(
		sceditor.val(),
		'<p>The quick "brown|" fox jumps over the lazy dog.<br /></p>'
	);
});


QUnit.test('getWysiwygEditorValue() - Filter', function (assert) {
	sceditor.getRangeHelper().clear();

	assert.htmlEqual(
		sceditor.getWysiwygEditorValue(),
		'<p>The quick brown fox jumps over the lazy dog.<br /></p>'
	);

	assert.htmlEqual(
		sceditor.getWysiwygEditorValue(true),
		'<p>The quick brown fox jumps over the lazy dog.<br /></p>'
	);


	reloadEditor({
		format: 'test'
	});

	sceditor.getRangeHelper().clear();

	assert.htmlEqual(
		sceditor.getWysiwygEditorValue(false),
		'<p><b>test wysiwyg</b></p>'
	);

	assert.htmlEqual(
		sceditor.getWysiwygEditorValue(true),
		'<p><b>test source</b></p>'
	);
});


QUnit.test('getSourceEditorValue()', function (assert) {
	sceditor.getRangeHelper().clear();
	sceditor.sourceMode(true);
	sceditor.val('<p>The quick brown fox jumps ' +
		'over the lazy dog.<br /></p>');

	assert.htmlEqual(
		sceditor.getSourceEditorValue(true),
		'<p>The quick brown fox jumps over the lazy dog.<br /></p>'
	);

	assert.htmlEqual(
		sceditor.getSourceEditorValue(false),
		'<p>The quick brown fox jumps over the lazy dog.<br /></p>'
	);
});

QUnit.test('getSourceEditorValue() - Uses format', function (assert) {
	reloadEditor({
		format: 'test'
	});

	sceditor.getRangeHelper().clear();
	sceditor.sourceMode(true);
	assert.htmlEqual(
		sceditor.getSourceEditorValue(false),
		'<p><b>test source</b></p>'
	);

	assert.htmlEqual(
		sceditor.getSourceEditorValue(true),
		'<p><b>test wysiwyg</b></p>'
	);
});


QUnit.test('updateOriginal()', function (assert) {
	var textarea = $('textarea').get(1);
	var body = sceditor.getBody();

	body.innerHTML = '<div>text 1234...</div>';

	sceditor.getRangeHelper().clear();
	sceditor.updateOriginal();

	assert.htmlEqual(textarea.value, '<div>text 1234...</div>');
});


QUnit.test('Insert image XSS', function (assert) {
	var done = assert.async();

	reloadEditor({});

	var called = false;
	sceditor.getBody().xss = function () {
		called = true;
	};

	var button = document.getElementsByClassName('sceditor-button-image')[0];
	defaultCommands.image.exec.call(sceditor, button);

	var dropdown = document.getElementsByClassName('sceditor-insertimage')[0];
	var input = document.getElementById('image');
	var insertButton = dropdown.getElementsByClassName('button')[0];

	input.value = '<img src="http://url.to.file.which/not.exist" onerror=body.xss();>';
	insertButton.click();

	sceditor.getBody().addEventListener('error', function () {
		setTimeout(function () {
			assert.notOk(called);
			done();
		}, 1);
	}, true);
});

QUnit.test('Insert HTML filter JS', function (assert) {
	var done = assert.async();

	reloadEditor({
		format: 'xhtml'
	});

	var called = false;
	sceditor.getBody().xss = function () {
		called = true;
	};
	sceditor.wysiwygEditorInsertHtml('<img src="http://url.to.file.which/not.exist" onerror=body.xss();>');
	sceditor.getBody().addEventListener('error', function () {
		setTimeout(function () {
			assert.notOk(called);
			done();
		}, 1);
	}, true);
});



QUnit.test('Allow target=blank links', function (assert) {
	reloadEditor({
		format: 'xhtml'
	});

	sceditor.val(
		'<a href="#" target="_blank">blank</a>' +
		'<a href="#" rel="  noopener" target="_blank">safe</a>' +
		'<a href="#" rel="noreferrer" target="_blank">referer</a>' +
		'<a href="#" rel="noreferrernoopener" target="_blank">invalid noopener</a>' +
		'<a href="#" target="blank">removed</a>' +
		'<img src="removed.jpg" target="_blank" />'
	);
	assert.htmlEqual(sceditor.val(), '<p>\n	' +
		'<a href=\"#\" rel=\"noopener\" target=\"_blank\">blank</a>' +
		'<a href=\"#\" rel=\"noopener\" target=\"_blank\">safe</a>' +
		'<a href=\"#\" rel=\"noopener noreferrer\" target=\"_blank\">referer</a>' +
		'<a href=\"#\" rel=\"noopener noreferrernoopener\" target=\"_blank\">invalid noopener</a>' +
		'<a href="#">removed</a>' +
		'<img src=\"removed.jpg\" />\n' +
	'</p>');
});


QUnit.test('Do not wrap whitespace text nodes', function (assert) {
	var body = sceditor.getBody();
	var rangeHelper = sceditor.getRangeHelper();
	var testHtml = '<p>test</p>     ';

	sceditor.focus();

	body.innerHTML = testHtml;

	var range = rangeHelper.cloneSelected();
	range.setStartAfter(body.firstChild.firstChild);
	range.collapse(true);
	rangeHelper.selectRange(range);
	body.dispatchEvent(new Event('selectionchange'));

	var range = rangeHelper.cloneSelected();
	range.setStart(body.lastChild, 1);
	range.collapse(true);
	rangeHelper.selectRange(range);
	body.dispatchEvent(new Event('selectionchange'));

	assert.htmlEqual(body.innerHTML, testHtml);
});


QUnit.test('markers round-trip as marker strings', function (assert) {
	var body;
	var saved;

	reloadEditor({
		format: 'xhtml',
		markers: 'image,gallery,fa,blog'
	});

	sceditor.val(
		'<p>[image 2]</p>' +
		'<p>иконка [fa plus] тут</p>' +
		'<p>[gallery 1 3]</p>' +
		'<pre>[image 1]</pre>',
		false
	);

	body = sceditor.getBody();

	assert.strictEqual(body.querySelectorAll('.sceditor-marker').length, 3);
	assert.strictEqual(
		body.querySelector('[data-sceditor-marker="[image 2]"]')
			.getAttribute('contenteditable'),
		'false'
	);
	assert.strictEqual(body.querySelector('pre').textContent, '[image 1]');

	saved = sceditor.val();

	assert.ok(saved.indexOf('[image 2]') !== -1);
	assert.ok(saved.indexOf('[fa plus]') !== -1);
	assert.ok(saved.indexOf('[gallery 1 3]') !== -1);
	assert.ok(saved.indexOf('[image 1]') !== -1);
	assert.strictEqual(saved.indexOf('sceditor-marker'), -1);
	assert.strictEqual(saved.indexOf('sceditor-block-'), -1);
	assert.strictEqual(saved.indexOf('sceditor-drag'), -1);
	assert.strictEqual(saved.indexOf('sceditor-rail'), -1);
	assert.strictEqual(saved.indexOf('data-sceditor-marker'), -1);
	assert.strictEqual(saved.indexOf('\u200B'), -1);
});


QUnit.test('bbcode menu inserts faq and stats blocks', function (assert) {
	var button;
	var dropdown;
	var saved;

	reloadEditor({
		format: 'xhtml',
		markers: 'image,gallery,fa,blog,faq,stats',
		toolbar: 'bbcode'
	});

	button = document.getElementsByClassName('sceditor-button-bbcode')[0];
	defaultCommands.bbcode.exec.call(sceditor, button);
	dropdown = document.getElementsByClassName('sceditor-bbcode')[0];

	assert.strictEqual(
		dropdown.querySelectorAll('.sceditor-bbcode-option').length,
		6
	);

	dropdown.querySelector('[data-kind="faq"]').click();
	saved = sceditor.val();
	assert.ok(saved.indexOf('[faq]') !== -1);
	assert.ok(saved.indexOf('[q]') !== -1);
	assert.ok(saved.indexOf('[a]') !== -1);
	assert.ok(saved.indexOf('[/faq]') !== -1);

	defaultCommands.bbcode.exec.call(sceditor, button);
	dropdown = document.getElementsByClassName('sceditor-bbcode')[0];
	dropdown.querySelector('[data-kind="stats"]').click();
	saved = sceditor.val();
	assert.ok(saved.indexOf('[stats]') !== -1);
	assert.ok(saved.indexOf('[stat 100]') !== -1);
	assert.ok(saved.indexOf('[/stats]') !== -1);
	assert.strictEqual(saved.indexOf('sceditor-marker'), -1);
});


QUnit.test('faq and stats markers round-trip as marker strings',
	function (assert) {
		var body;
		var saved;

		reloadEditor({
			format: 'xhtml',
			markers: 'faq,stats'
		});

		sceditor.val(
			'<p>[faq]</p>' +
			'<p>[q]Как хранить смесь?[/q]</p>' +
			'<p>[a]В сухом месте.[/a]</p>' +
			'<p>[/faq]</p>' +
			'<p>[stats]</p>' +
			'<p>[stat 125%]выгоды с нами[/stat]</p>' +
			'<p>[/stats]</p>',
			false
		);

		body = sceditor.getBody();

		assert.strictEqual(body.querySelectorAll('.sceditor-marker').length, 10);
		assert.strictEqual(
			body.querySelector('[data-sceditor-marker="[faq]"]')
				.getAttribute('contenteditable'),
			'false'
		);
		assert.ok(body.querySelector('[data-sceditor-marker="[stat 125%]"]'));

		saved = sceditor.val();

		assert.ok(saved.indexOf('[faq]') !== -1);
		assert.ok(saved.indexOf('[q]Как хранить смесь?[/q]') !== -1);
		assert.ok(saved.indexOf('[a]В сухом месте.[/a]') !== -1);
		assert.ok(saved.indexOf('[/faq]') !== -1);
		assert.ok(saved.indexOf('[stats]') !== -1);
		assert.ok(saved.indexOf('[stat 125%]выгоды с нами[/stat]') !== -1);
		assert.ok(saved.indexOf('[/stats]') !== -1);
		assert.strictEqual(saved.indexOf('sceditor-marker'), -1);
		assert.strictEqual(saved.indexOf('sceditor-block-'), -1);
		assert.strictEqual(saved.indexOf('data-sceditor-marker'), -1);
		assert.strictEqual(saved.indexOf('\u200B'), -1);
	}
);


QUnit.test('Enter starts a block, Shift+Enter stays inside',
	function (assert) {
		var body;
		var doc;
		var h2;
		var paragraph;
		var text;
		var range;
		var sel;
		var paragraphs;

		reloadEditor({
			format: 'xhtml'
		});
		sceditor.val('<h2>Заголовок</h2><p>Первая строка</p>', false);
		sceditor.focus();

		body = sceditor.getBody();
		doc = body.ownerDocument;
		h2 = body.querySelector('h2');
		text = h2.firstChild;
		range = doc.createRange();
		range.setStart(text, text.nodeValue.length);
		range.collapse(true);
		sel = doc.defaultView.getSelection();
		sel.removeAllRanges();
		sel.addRange(range);

		h2.dispatchEvent(new KeyboardEvent('keypress', {
			bubbles: true,
			cancelable: true,
			keyCode: 13,
			which: 13
		}));

		assert.strictEqual(h2.textContent, 'Заголовок');
		assert.strictEqual(h2.nextElementSibling.tagName, 'P');

		paragraph = Array.prototype.find.call(body.children, function (el) {
			return el.textContent.indexOf('Первая строка') !== -1;
		});
		text = paragraph.firstChild;
		range = doc.createRange();
		range.setStart(text, 6);
		range.collapse(true);
		sel.removeAllRanges();
		sel.addRange(range);
		paragraphs = body.querySelectorAll('p').length;

		paragraph.dispatchEvent(new KeyboardEvent('keypress', {
			bubbles: true,
			cancelable: true,
			keyCode: 13,
			which: 13,
			shiftKey: true
		}));

		assert.strictEqual(body.querySelectorAll('p').length, paragraphs);
		assert.ok(paragraph.querySelector('br'));
	}
);


QUnit.test('Enter inside faq or stats keeps the block',
	function (assert) {
		var body;
		var doc;
		var box;
		var text;
		var range;
		var sel;
		var saved;

		reloadEditor({
			format: 'xhtml',
			markers: 'faq,stats'
		});
		sceditor.val(
			'<p>[faq]</p>' +
			'<p>[q]Как хранить смесь?[/q]</p>' +
			'<p>[a]В сухом месте.[/a]</p>' +
			'<p>[/faq]</p>' +
			'<p>[stats]</p>' +
			'<p>[stat 125%]выгоды с нами[/stat]</p>' +
			'<p>[/stats]</p>',
			false
		);
		sceditor.focus();

		body = sceditor.getBody();
		doc = body.ownerDocument;
		sel = doc.defaultView.getSelection();
		box = body.querySelector('.sceditor-structure-faq');
		text = Array.prototype.find.call(
			box.querySelectorAll('p')[1].childNodes,
			function (node) {
				return node.nodeType === 3 &&
					node.nodeValue.indexOf('хранить') !== -1;
			}
		);
		range = doc.createRange();
		range.setStart(text, text.nodeValue.indexOf('хранить') + 3);
		range.collapse(true);
		sel.removeAllRanges();
		sel.addRange(range);

		text.parentNode.dispatchEvent(new KeyboardEvent('keypress', {
			bubbles: true,
			cancelable: true,
			keyCode: 13,
			which: 13
		}));

		box = body.querySelector('.sceditor-structure-faq');
		assert.ok(box);
		assert.ok(box.textContent.indexOf('Как хранить смесь?') !== -1);
		assert.ok(box.querySelector('[data-sceditor-marker="[/faq]"]'));
		assert.strictEqual(
			Array.prototype.some.call(body.children, function (el) {
				return el.tagName === 'P' &&
					el.textContent.indexOf('нить смесь') !== -1;
			}),
			false
		);

		box = body.querySelector('.sceditor-structure-stats');
		text = Array.prototype.find.call(
			box.querySelectorAll('p')[1].childNodes,
			function (node) {
				return node.nodeType === 3 &&
					node.nodeValue.indexOf('выгоды') !== -1;
			}
		);
		range = doc.createRange();
		range.setStart(text, text.nodeValue.indexOf('выгоды') + 4);
		range.collapse(true);
		sel.removeAllRanges();
		sel.addRange(range);

		text.parentNode.dispatchEvent(new KeyboardEvent('keypress', {
			bubbles: true,
			cancelable: true,
			keyCode: 13,
			which: 13
		}));

		box = body.querySelector('.sceditor-structure-stats');
		assert.ok(box);
		assert.ok(box.textContent.indexOf('выгоды с нами') !== -1);
		assert.ok(box.querySelector('[data-sceditor-marker="[/stats]"]'));

		saved = sceditor.val();
		assert.ok(saved.indexOf('[q]Как хранить смесь?[/q]') !== -1);
		assert.ok(saved.indexOf('[stat 125%]выгоды с нами[/stat]') !== -1);
		assert.strictEqual(saved.indexOf('sceditor-structure-edge'), -1);
		assert.strictEqual(saved.indexOf('Как хра<br'), -1);
		assert.strictEqual(saved.indexOf('выго<br'), -1);
	}
);


QUnit.test('drag handle moves a block and is not saved', function (assert) {
	var body;
	var doc;
	var handles;
	var blocks;
	var handle;
	var target;
	var down;
	var move;
	var saved;
	var order;

	reloadEditor({
		format: 'xhtml'
	});
	sceditor.val('<p>Первый</p><p>Второй</p><h2>Низ</h2>', false);

	body = sceditor.getBody();
	doc = body.ownerDocument;
	handles = body.querySelectorAll('.sceditor-drag');
	blocks = Array.prototype.filter.call(body.children, function (el) {
		return !el.classList.contains('sceditor-rail') &&
			!el.classList.contains('sceditor-nlf');
	});

	assert.strictEqual(handles.length, blocks.length);
	handle = handles[blocks.length - 1];
	target = blocks[0].getBoundingClientRect();

	down = new PointerEvent('pointerdown', {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		button: 0,
		clientX: 8,
		clientY: 8
	});
	handle.dispatchEvent(down);

	move = new PointerEvent('pointermove', {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		button: 0,
		clientX: 8,
		clientY: target.top - 30
	});
	doc.dispatchEvent(move);
	doc.dispatchEvent(new PointerEvent('pointerup', {
		bubbles: true,
		cancelable: true,
		pointerId: 1,
		button: 0,
		clientX: 8,
		clientY: target.top - 30
	}));

	order = Array.prototype.filter.call(body.children, function (el) {
		return !el.classList.contains('sceditor-rail') &&
			!el.classList.contains('sceditor-nlf');
	});

	assert.strictEqual(order[0].tagName, 'H2');
	assert.strictEqual(order[0].textContent, 'Низ');

	saved = sceditor.val();
	assert.ok(saved.indexOf('Низ') < saved.indexOf('Первый'));
	assert.strictEqual(saved.indexOf('sceditor-drag'), -1);
	assert.strictEqual(saved.indexOf('sceditor-rail'), -1);
	assert.strictEqual(saved.indexOf('sceditor-ghost'), -1);
	assert.strictEqual(saved.indexOf('is-drag-source'), -1);
});


QUnit.test('drag handles follow layout, source mode and loose images',
	function (assert) {
		var pixel = 'data:image/gif;base64,' +
			'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
		var body;
		var quoteTop;

		function blocks() {
			return Array.prototype.filter.call(body.children, function (el) {
				return !el.classList.contains('sceditor-rail') &&
					!el.classList.contains('sceditor-nlf');
			});
		}

		function assertHandlesSitOnBlocks() {
			var items = blocks();
			var handles = body.querySelectorAll('.sceditor-drag');
			var i;
			var top;

			assert.strictEqual(handles.length, items.length);

			if (handles.length < 2) {
				assert.ok(false, 'handles ' + handles.length);
				return;
			}

			for (i = 0; i < items.length; i++) {
				top = parseFloat(handles[i].style.top);
				assert.ok(
					Math.abs(top - (items[i].offsetTop + 2)) <= 1,
					items[i].nodeName
				);
			}

			assert.ok(parseFloat(handles[1].style.top) >
				parseFloat(handles[0].style.top));
		}

		reloadEditor({
			format: 'xhtml'
		});
		sceditor.val(
			'<h2>Заголовок</h2>' +
			'<p>слово слово слово слово слово слово слово слово ' +
			'слово слово слово слово слово слово слово слово</p>' +
			'<blockquote>Цитата, которой нужна ширина колонки, ' +
			'чтобы переносы строк сдвинули всё, что стоит ниже.' +
			'</blockquote>' +
			'<ul><li>пункт</li><li>ещё пункт</li></ul>' +
			'<table><tbody><tr><td>ячейка</td><td>вторая</td></tr>' +
			'</tbody></table>' +
			'<p><img alt="" src="' + pixel + '"></p>' +
			'<img alt="" src="' + pixel + '">' +
			'<img alt="" src="' + pixel + '">',
			false
		);

		body = sceditor.getBody();

		assert.strictEqual(body.querySelectorAll(':scope > img').length, 0);
		assert.ok(body.querySelectorAll('p img').length >= 3);
		assertHandlesSitOnBlocks();

		quoteTop = body.querySelector('blockquote').offsetTop;
		sceditor.width(140);
		assert.ok(body.querySelector('blockquote').offsetTop > quoteTop);
		assertHandlesSitOnBlocks();

		sceditor.sourceMode(true);
		sceditor.sourceMode(false);
		body = sceditor.getBody();
		assertHandlesSitOnBlocks();

		assert.strictEqual(sceditor.val().indexOf('sceditor-drag'), -1);
		assert.strictEqual(sceditor.val().indexOf('sceditor-rail'), -1);
	}
);


QUnit.test('table structure changes from the visual menu', function (assert) {
	var body;
	var doc;
	var cell;
	var range;
	var sel;
	var menu;
	var saved;

	function caretIn(node) {
		range = doc.createRange();
		range.selectNodeContents(node);
		range.collapse(true);
		sel.removeAllRanges();
		sel.addRange(range);
	}

	function openMenu() {
		sceditor.commands.table.exec.call(
			sceditor,
			document.createElement('div')
		);
		menu = document.querySelector('.sceditor-inserttable');
	}

	function choose(action) {
		openMenu();
		menu.querySelector('[data-action="' + action + '"]').click();
	}

	reloadEditor({
		format: 'xhtml'
	});
	sceditor.val(
		'<table><tbody><tr><td>a</td><td>b</td></tr>' +
		'<tr><td>c</td><td>d</td></tr></tbody></table>',
		false
	);
	body = sceditor.getBody();
	doc = body.ownerDocument;
	sel = doc.defaultView.getSelection();
	cell = body.querySelector('td');
	caretIn(cell);

	openMenu();
	assert.strictEqual(menu.querySelectorAll('[data-action]').length, 7);
	assert.strictEqual(menu.querySelector('#rows'), null);
	sceditor.closeDropDown(true);

	choose('row-after');
	assert.strictEqual(body.querySelectorAll('tr').length, 3);
	assert.strictEqual(body.querySelectorAll('tr')[1].textContent, '');

	caretIn(body.querySelector('td'));
	choose('col-after');
	assert.strictEqual(body.querySelector('tr').children.length, 3);
	assert.strictEqual(
		body.querySelectorAll('tr')[2].children.length,
		3
	);

	caretIn(body.querySelector('td'));
	choose('table-delete');
	assert.strictEqual(body.querySelector('table'), null);

	saved = sceditor.val();
	assert.strictEqual(saved.indexOf('<table'), -1);
	assert.strictEqual(saved.indexOf('border-collapse'), -1);
});


QUnit.test('hovering a table shows controls that are not saved',
	function (assert) {
		var body;
		var doc;
		var cell;
		var ui;
		var rows;
		var dot;
		var from;
		var to;
		var done = assert.async();
		var view;

		function drag(handle, x0, y0, x1, y1) {
			handle.dispatchEvent(new PointerEvent('pointerdown', {
				bubbles: true,
				cancelable: true,
				pointerId: 7,
				button: 0,
				clientX: x0,
				clientY: y0
			}));
			doc.dispatchEvent(new PointerEvent('pointermove', {
				bubbles: true,
				cancelable: true,
				pointerId: 7,
				button: 0,
				clientX: x1,
				clientY: y1
			}));
			doc.dispatchEvent(new PointerEvent('pointerup', {
				bubbles: true,
				cancelable: true,
				pointerId: 7,
				button: 0,
				clientX: x1,
				clientY: y1
			}));
		}

		reloadEditor({
			format: 'xhtml'
		});
		sceditor.val(
			'<table><tbody><tr><td>a</td><td>b</td></tr>' +
			'<tr><td>c</td><td>d</td></tr></tbody></table>',
			false
		);
		body = sceditor.getBody();
		doc = body.ownerDocument;
		cell = body.querySelector('td');
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true
		}));
		ui = body.querySelector('.sceditor-table-ui');

		assert.ok(ui);
		assert.strictEqual(ui.querySelectorAll('.sceditor-table-add-row').length, 1);
		assert.strictEqual(ui.querySelectorAll('.sceditor-table-add-col').length, 1);
		assert.strictEqual(ui.querySelector('.sceditor-table-insert').hidden, true);
		assert.ok(ui.querySelector('[data-action="del-row"]'));
		assert.ok(ui.querySelector('[data-action="del-col"]'));
		assert.strictEqual(ui.querySelector('[data-action="table-delete"]'), null);
		ui.querySelector('.sceditor-table-add-row').dispatchEvent(
			new PointerEvent('pointermove', { bubbles: true })
		);
		assert.strictEqual(
			ui.querySelector('.sceditor-table-shift').hidden,
			false
		);

		from = body.querySelector('table').getBoundingClientRect();
		to = body.querySelectorAll('tr')[1].getBoundingClientRect();
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true,
			clientX: from.left + (from.width / 2),
			clientY: to.top
		}));
		assert.strictEqual(ui.querySelector('.sceditor-table-insert').hidden, false);
		ui.querySelector('.sceditor-table-insert').dispatchEvent(
			new PointerEvent('pointermove', { bubbles: true })
		);
		assert.strictEqual(
			ui.querySelector('.sceditor-table-shift').hidden,
			false
		);
		ui.querySelector('.sceditor-table-insert').click();
		assert.strictEqual(body.querySelectorAll('tr').length, 3);
		assert.strictEqual(
			body.querySelectorAll('tr')[0].textContent,
			'ab'
		);
		assert.strictEqual(
			body.querySelectorAll('tr')[1].textContent,
			''
		);
		cell = body.querySelector('td');
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true
		}));
		ui.querySelector('[data-action="del-row"]').click();
		assert.strictEqual(body.querySelectorAll('tr').length, 2);
		assert.strictEqual(body.querySelectorAll('tr')[1].textContent, 'cd');
		assert.strictEqual(ui.querySelector('.sceditor-table-menu'), null);

		sceditor.val(
			'<table><tbody><tr><td>a</td><td>b</td></tr>' +
			'<tr><td>c</td><td>d</td></tr></tbody></table>',
			false
		);
		body = sceditor.getBody();
		doc = body.ownerDocument;
		cell = body.querySelector('td');
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true
		}));
		ui = body.querySelector('.sceditor-table-ui');
		ui.querySelector('.sceditor-table-add-row').click();
		assert.strictEqual(body.querySelectorAll('tr').length, 3);

		cell = body.querySelector('td');
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true
		}));
		rows = body.querySelectorAll('tr');
		from = rows[0].getBoundingClientRect();
		to = rows[rows.length - 1].getBoundingClientRect();
		dot = ui.querySelector('[data-drag="row"]');
		drag(dot, from.left, from.top + 4, from.left, to.bottom + 12);
		rows = body.querySelectorAll('tr');
		assert.strictEqual(rows[0].textContent, 'cd');
		assert.strictEqual(rows[rows.length - 1].textContent, 'ab');

		ui = body.querySelector('.sceditor-table-ui');
		cell = body.querySelector('td');
		cell.dispatchEvent(new PointerEvent('pointermove', {
			bubbles: true,
			clientX: cell.getBoundingClientRect().left + 4,
			clientY: cell.getBoundingClientRect().top + 4
		}));
		ui = body.querySelector('.sceditor-table-ui');
		from = body.querySelector('td').getBoundingClientRect();
		to = body.querySelectorAll('td')[1].getBoundingClientRect();
		dot = ui.querySelector('[data-drag="col"]');
		drag(dot, from.left + 4, from.top + 4, to.right + 12, from.top + 4);
		assert.strictEqual(body.querySelector('tr').textContent, 'dc');

		view = body.ownerDocument.defaultView;
		view.requestAnimationFrame(function () {
			view.requestAnimationFrame(function () {
				assert.ok(body.querySelector('.sceditor-table-ui'));
				assert.strictEqual(
					sceditor.val().indexOf('sceditor-table-ui'),
					-1
				);
				assert.strictEqual(sceditor.val().indexOf('data-action'), -1);
				done();
			});
		});
	}
);




QUnit.test('FAQ and stats keep paired markers during keyboard edits',
	function (assert) {
		var body;
		var sel;
		var q;
		var a;
		var stat;
		var box;

		function key(code) {
			body.dispatchEvent(new KeyboardEvent(
				code === 13 ? 'keypress' : 'keydown', {
					bubbles: true, cancelable: true, which: code, keyCode: code
				}
			));
		}

		reloadEditor({ format: 'xhtml', markers: 'faq,stats' });
		sceditor.val('<p>[faq][q]Q[/q][a]A[/a][/faq]</p>' +
			'<p>[stats][stat 1]One[/stat][stat 2]Two[/stat][/stats]</p>',
		false);
		sceditor.focus();
		body = sceditor.getBody();
		sel = body.ownerDocument.getSelection();
		q = body.querySelector('[data-sceditor-marker="[q]"]');
		a = body.querySelector('[data-sceditor-marker="[a]"]');
		sel.collapse(q.nextSibling, 0);
		key(8);
		assert.ok(body.contains(q));
		sel.setBaseAndExtent(q.nextSibling, 0, a.nextSibling, 1);
		key(13);
		key(46);
		assert.ok(body.contains(a));
		sel.collapse(q.nextSibling, 1);
		key(13);
		assert.strictEqual(sel.anchorNode, a.nextSibling);
		sel.collapse(a.nextSibling, 1);
		key(39);
		key(13);
		assert.strictEqual(sel.anchorNode.previousSibling.textContent, '[q]');
		assert.strictEqual(body.querySelectorAll(
			'[data-sceditor-marker="[a]"]').length, 2);
		box = body.querySelector('.sceditor-structure-stats');
		stat = box.querySelector('[data-sceditor-marker="[/stat]"]');
		sel.collapse(stat.previousSibling, 3);
		key(46);
		assert.ok(body.contains(stat));
		key(39);
		key(13);
		assert.strictEqual(sel.anchorNode.parentNode,
			stat.parentNode.nextElementSibling);
		key(39);
		key(13);
		key(39);
		key(13);
		assert.strictEqual(box.querySelectorAll(
			'[data-sceditor-marker="[/stat]"]').length, 4);
		assert.strictEqual(sceditor.val().indexOf('[stat 0]'), -1);
	});


QUnit.test('Edit a statistic inline and remove whole items', function (assert) {
	var body;
	var doc;
	var stat;
	var input;
	var sel;

	reloadEditor({ format: 'xhtml', markers: 'faq,stats' });
	sceditor.val('<p>[faq][q]Q[/q][a]A[/a][q]Next[/q][a]B[/a][/faq]</p>' +
		'<p>[stats][stat 1]One[/stat][stat 2]Two[/stat][/stats]</p>',
	false);
	sceditor.focus();
	body = sceditor.getBody();
	doc = body.ownerDocument;
	sel = doc.getSelection();

	function key(el, name, alt) {
		el.dispatchEvent(new KeyboardEvent('keydown', {
			key: name, altKey: !!alt, bubbles: true, cancelable: true
		}));
	}

	stat = body.querySelector('[data-sceditor-marker="[stat 1]"]');
	sel.collapse(stat.nextSibling, 1);
	key(body, 'F2');
	input = stat.querySelector('input');
	assert.ok(input);
	input.value = '42%';
	key(input, 'Enter');
	assert.ok(sceditor.val().includes('[stat 42%]One[/stat]'));
	key(body, 'F2');
	input = stat.querySelector('input');
	input.value = '77';
	key(input, 'Escape');
	assert.ok(sceditor.val().includes('[stat 42%]'));
	key(body, 'Delete', true);
	assert.notOk(body.contains(stat));
	assert.ok(sceditor.val().includes('[stat 2]Two[/stat]'));
	body.querySelector('.sceditor-structure-stats button').click();
	assert.notOk(body.querySelector('.sceditor-structure-stats'));
	sel.collapse(body.querySelector(
		'[data-sceditor-marker="[a]"]').nextSibling, 0);
	key(body, 'Delete', true);
	assert.notOk(sceditor.val().includes('[q]Q'));
	assert.ok(sceditor.val().includes('[q]Next[/q]'));
	assert.notOk(sceditor.val().includes('button'));
	body.querySelector('.sceditor-structure-faq button').click();
	assert.notOk(body.querySelector('.sceditor-structure-faq'));
	assert.ok(body.contains(sel.anchorNode));
});


QUnit.test('Backspace outside empty items and ArrowRight in stat value',
	function (assert) {
		var body;
		var sel;
		var input;
		var stat;

		function key(el, name) {
			el.dispatchEvent(new KeyboardEvent('keydown', {
				key: name, bubbles: true, cancelable: true
			}));
		}

		function backspace(tag) {
			var el = body.querySelector('[data-sceditor-marker="' + tag + '"]');

			sel.collapse(el.nextSibling, 1);
			key(body, 'Backspace');
		}

		reloadEditor({ format: 'xhtml', markers: 'faq,stats' });
		sceditor.val('<p>[faq][q] [/q][a] [/a][q] [/q][a]Keep[/a][/faq]</p>' +
			'<p>[stats][stat 0] [/stat][stat 12]Text[/stat][/stats]</p>',
		false);
		sceditor.focus();
		body = sceditor.getBody();
		sel = body.ownerDocument.getSelection();
		backspace('[/q]');
		backspace('[/a]');
		assert.strictEqual(body.querySelectorAll(
			'[data-sceditor-marker="[q]"]').length, 1);
		assert.ok(sceditor.val().includes('Keep'));
		backspace('[/stat]');
		backspace('[/stat]');
		assert.strictEqual(body.querySelectorAll(
			'[data-sceditor-marker="[/stat]"]').length, 1);
		stat = body.querySelector('[data-sceditor-marker="[stat 12]"]');
		sel.collapse(stat.nextSibling, 0);
		key(body, 'ArrowLeft');
		input = stat.querySelector('input');
		input.value = '345';
		input.setSelectionRange(1, 1);
		key(input, 'ArrowRight');
		assert.ok(stat.contains(input));
		input.setSelectionRange(3, 3);
		key(input, 'ArrowRight');
		assert.notOk(stat.contains(input));
		assert.strictEqual(sel.anchorNode, stat.nextSibling);
		assert.strictEqual(sel.anchorOffset, 0);
		assert.ok(sceditor.val().includes('[stat 345]Text[/stat]'));
	});


QUnit.test('Walk through stat and delete only complete items', function (assert) {
	var body;
	var sel;
	var open;
	var close;
	var input;
	var box;

	function key(el, name) {
		el.dispatchEvent(new KeyboardEvent('keydown', {
			key: name, bubbles: true, cancelable: true
		}));
	}

	reloadEditor({ format: 'xhtml', markers: 'faq,stats' });
	sceditor.val('<p>[faq][q]Q[/q][a]A[/a][/faq]</p>' +
		'<p>[stats][stat 12]Text[/stat][stat 3]Keep[/stat][/stats]</p>',
	false);
	sceditor.focus();
	body = sceditor.getBody();
	sel = body.ownerDocument.getSelection();
	open = body.querySelector('[data-sceditor-marker="[stat 12]"]');
	close = body.querySelector('[data-sceditor-marker="[/stat]"]');
	sel.collapse(open.previousSibling, 0);
	key(body, 'ArrowRight');
	input = open.querySelector('input');
	assert.strictEqual(input.selectionEnd, 0);
	key(input, 'ArrowLeft');
	assert.strictEqual(sel.anchorNode, open.previousSibling);
	sel.collapse(open.nextSibling, 0);
	key(body, 'ArrowLeft');
	input = open.querySelector('input');
	assert.strictEqual(input.selectionStart, 2);
	key(input, 'ArrowRight');
	assert.strictEqual(sel.anchorNode, open.nextSibling);
	sel.collapse(close.nextSibling, 1);
	key(body, 'ArrowLeft');
	assert.strictEqual(sel.anchorNode, close.previousSibling);
	assert.strictEqual(sel.anchorOffset, 4);
	sel.selectAllChildren(open.parentNode);
	key(body, 'Backspace');
	assert.notOk(body.contains(open));
	assert.ok(sceditor.val().includes('Keep'));
	box = body.querySelector('.sceditor-structure-faq');
	sel.selectAllChildren(box.children[1]);
	key(body, 'Backspace');
	assert.ok(body.contains(box));
	sel.selectAllChildren(box);
	key(body, 'Backspace');
	assert.notOk(body.contains(box));
	assert.ok(sceditor.val().includes('Keep'));
});

QUnit.test('Heading samples avoid host form heading styles', function (assert) {
	var menu;
	var selected;

	reloadEditor({ toolbar: 'heading', headings: 'p,h2,h3,h4,h5' });
	defaultCommands.heading._dropDown(sceditor,
		document.querySelector('.sceditor-button-heading'), function (tag) {
			selected = tag;
		});
	menu = document.querySelector('.sceditor-heading-picker');
	assert.notOk(menu.querySelector('p,h1,h2,h3,h4,h5,h6'));
	assert.strictEqual(menu.querySelectorAll('a > span').length, 5);
	menu.querySelector('[data-tag="h2"] span').click();
	assert.strictEqual(selected, 'h2');
});

import { highlightSource } from 'src/lib/sourceHighlight.js';

QUnit.module('lib/sourceHighlight');


QUnit.test('highlightSource() colours BB codes like tags',
	function (assert) {
		var html = highlightSource(
			'<p>\n\t[image 2]\n</p>\n<p>\n\t[faq]\n\t\t' +
		'[q]Как?[/q]\n\t\t[stat 125%]выгоды[/stat]\n\t[/faq]\n</p>\n' +
		'<p>[blog 12] [fa plus]</p>\n<pre>[faq]</pre>'
		);

		assert.ok(html.indexOf('sce-t">image</span>') !== -1);
		assert.ok(html.indexOf('sce-a">2</span>') !== -1);
		assert.ok(html.indexOf('sce-t">faq</span>') !== -1);
		assert.ok(html.indexOf('sce-t">q</span>') !== -1);
		assert.ok(html.indexOf('sce-t">stat</span>') !== -1);
		assert.ok(html.indexOf('sce-a">125%</span>') !== -1);
		assert.ok(html.indexOf('sce-t">blog</span>') !== -1);
		assert.ok(html.indexOf('sce-a">12</span>') !== -1);
		assert.ok(html.indexOf('sce-t">fa</span>') !== -1);
		assert.ok(html.indexOf('sce-a">plus</span>') !== -1);
		assert.ok(html.indexOf('[<span class="sce-t">faq</span>]') !== -1);
		assert.ok(html.indexOf('[/<span class="sce-t">faq</span>]') !== -1);
		assert.strictEqual(
			(html.match(/sce-t">faq<\/span>/g) || []).length,
			2
		);
		assert.strictEqual((html.match(/\[faq\]/g) || []).length, 1);
	});

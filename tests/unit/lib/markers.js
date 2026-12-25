import * as markers from 'src/lib/markers.js';

QUnit.module('lib/markers');


QUnit.test('enabled() keeps known kinds only', function (assert) {
	assert.deepEqual(markers.enabled(''), {});
	assert.deepEqual(markers.enabled('image, nope ,FA'), {
		image: true,
		fa: true
	});
	assert.deepEqual(markers.enabled(['blog', 'gallery']), {
		blog: true,
		gallery: true
	});
	assert.deepEqual(markers.enabled('faq,stats'), {
		faq: true,
		stats: true
	});
});


QUnit.test('placeholders() leaves disabled kinds as text', function (assert) {
	var html = '<p>[image 2]</p> [fa plus] [blog 9]';

	assert.strictEqual(
		markers.placeholders(html, markers.enabled('fa')),
		'<p>[image 2]</p> ' +
			'<span class="sceditor-marker sceditor-marker-fa ' +
			'sceditor-marker-fa-solid">' +
			'<span class="sceditor-marker-name">plus</span></span>' +
			' [blog 9]'
	);
});


QUnit.test('placeholders() draws a numbered block', function (assert) {
	var kinds = markers.enabled('image,gallery,blog,fa');

	assert.strictEqual(
		markers.placeholders('<p>[image 2]</p>', kinds),
		'<span class="sceditor-marker sceditor-marker-image">' +
			'<span class="sceditor-marker-kind">image</span>' +
			'<span class="sceditor-marker-num">2</span></span>'
	);
	assert.strictEqual(
		markers.placeholders('<p>ряд [gallery 1 3]</p>', kinds),
		'<p>ряд <span class="sceditor-marker sceditor-marker-gallery">' +
			'<span class="sceditor-marker-kind">gallery</span>' +
			'<span class="sceditor-marker-num">1\u20133</span></span></p>'
	);
	assert.strictEqual(
		markers.placeholders('<pre><code>[image 1]</code></pre>', kinds),
		'<pre><code>[image 1]</code></pre>'
	);
	assert.ok(
		markers.placeholders('[fa brands telegram]', kinds)
			.indexOf('sceditor-marker-fa-brands') > -1
	);
	assert.ok(
		markers.placeholders(
			'<p title="[image 4]">текст</p>',
			kinds
		).indexOf('title="[image 4]"') > -1
	);
});


QUnit.test('protect() and expand() round-trip the marker string',
	function (assert) {
		var root = document.createElement('div');

		root.innerHTML = '<p>до [image  7] после</p><pre>[image 1]</pre>';
		markers.protect(root, markers.enabled('image'));

		assert.strictEqual(
			root.querySelectorAll('.sceditor-marker').length,
			1
		);
		assert.strictEqual(
			root.querySelector('.sceditor-marker')
				.getAttribute('data-sceditor-marker'),
			'[image 7]'
		);
		assert.strictEqual(
			root.querySelector('.sceditor-marker').getAttribute(
				'contenteditable'
			),
			'false'
		);
		assert.strictEqual(root.querySelector('pre').textContent, '[image 1]');

		markers.expand(root);
		assert.strictEqual(
			root.querySelectorAll('.sceditor-marker').length,
			0
		);
		assert.strictEqual(
			root.querySelector('p').textContent,
			'до [image 7] после'
		);
	}
);


QUnit.test('protect() keeps a caret beside a lone marker', function (assert) {
	var root = document.createElement('div');
	var fixture = document.getElementById('qunit-fixture');
	var chips;
	var chip;
	var text;
	var range;

	root.innerHTML = '<p>[fa brand Telegram]</p><p>ab [image 3] cd</p>';
	fixture.appendChild(root);
	markers.protect(root, markers.enabled('fa,image'));

	chips = root.querySelectorAll('.sceditor-marker');
	assert.strictEqual(
		chips[0].getAttribute('data-sceditor-marker'),
		'[fa brands telegram]'
	);
	assert.strictEqual(chips[0].previousSibling.nodeValue, '\u200B');
	assert.strictEqual(chips[0].nextSibling.nodeValue, '\u200B');

	chip = chips[1];
	text = chip.previousSibling;
	range = document.createRange();
	range.setStart(text, text.nodeValue.length);
	range.collapse(true);
	assert.strictEqual(markers.adjacentMarker(range, -1), null);
	assert.strictEqual(markers.adjacentMarker(range, 1), chip);

	range.setStart(chips[0].nextSibling, 0);
	range.collapse(true);
	assert.strictEqual(markers.adjacentMarker(range, -1), chips[0]);

	markers.removeChip(chips[0]);
	assert.strictEqual(root.querySelectorAll('.sceditor-marker').length, 1);
	assert.ok(root.querySelector('br'));

	markers.expand(root);
	assert.strictEqual(
		root.querySelectorAll('p')[1].textContent,
		'ab [image 3] cd'
	);
	assert.strictEqual(root.textContent.indexOf('\u200B'), -1);
});


QUnit.test('labelBlocks() names a lone marker and leaves mixed text',
	function (assert) {
		var root = document.createElement('div');

		root.innerHTML = '<p>[image 2]</p>' +
			'<p>иконка [fa plus] тут</p>' +
			'<p><img src="mark.svg" alt=""></p>' +
			'<p class="sceditor-nlf"><br></p>';
		markers.protect(root, markers.enabled('image,fa'));

		assert.ok(root.children[0].classList.contains('sceditor-block-image'));
		assert.strictEqual(
			root.children[1].className.indexOf('sceditor-block-'),
			-1
		);
		assert.ok(root.children[2].classList.contains('sceditor-block-img'));
		assert.strictEqual(
			root.children[3].className.indexOf('sceditor-block-'),
			-1
		);

		assert.strictEqual(root.querySelectorAll('.sceditor-drag').length, 3);

		markers.clearBlockLabels(root);
		assert.strictEqual(root.innerHTML.indexOf('sceditor-block-'), -1);
		assert.strictEqual(root.innerHTML.indexOf('sceditor-rail'), -1);
		assert.strictEqual(
			root.querySelector('.sceditor-marker')
				.getAttribute('data-sceditor-marker'),
			'[image 2]'
		);
	}
);


QUnit.test('placeholders() draws faq and stats as page blocks',
	function (assert) {
		var kinds = markers.enabled('faq,stats');
		var html = '<p>[faq]</p><p>[question]Как?[/question]</p>' +
			'<p>[answer]Так.[/answer]</p><p>[/faq]</p>' +
			'<p>[stats]</p><p>[stat  125%]выгоды[/stat]</p><p>[/stats]</p>';
		var preview = markers.placeholders(html, kinds);

		assert.strictEqual(
			markers.placeholders('<p>[faq]</p>', kinds),
			'<p><span class="sceditor-marker sceditor-marker-faq">' +
				'[faq]</span></p>'
		);
		assert.ok(preview.indexOf('sceditor-preview-faq__question') > -1);
		assert.ok(preview.indexOf('Как?') > -1);
		assert.ok(preview.indexOf('sceditor-preview-stats__value') > -1);
		assert.ok(preview.indexOf('125%') > -1);
		assert.ok(
			markers.placeholders(
				'<p>[faq]<br>[q]Как?[/q]<br>[a]Так.[/a]<br>[/faq]</p>',
				kinds
			).indexOf('sceditor-preview-faq__question') > -1
		);
		assert.strictEqual(preview.indexOf('[question]'), -1);
		assert.strictEqual(preview.indexOf('[stat'), -1);
		assert.strictEqual(
			markers.placeholders('<p>[faq]</p>', markers.enabled('image')),
			'<p>[faq]</p>'
		);
		assert.strictEqual(
			markers.placeholders('<pre>[faq]</pre>', kinds),
			'<pre>[faq]</pre>'
		);
	}
);


QUnit.test('protect() and expand() keep faq and stats tags',
	function (assert) {
		var root = document.createElement('div');
		var chips;

		root.innerHTML = '<p>[ FAQ ]</p>' +
			'<p>[Q]Как хранить?[/Q]</p>' +
			'<p>[a]В сухом месте.[/a]</p>' +
			'<p>[/faq]</p>' +
			'<p>[stats]</p>' +
			'<p>[stat 99.8%]экономии[/stat]</p>' +
			'<p>[/stats]</p>' +
			'<pre>[faq]</pre>';
		markers.protect(root, markers.enabled('faq,stats'));

		chips = root.querySelectorAll('.sceditor-marker');
		assert.strictEqual(chips.length, 10);
		assert.strictEqual(
			chips[0].getAttribute('data-sceditor-marker'),
			'[faq]'
		);
		assert.strictEqual(
			chips[1].getAttribute('data-sceditor-marker'),
			'[q]'
		);
		assert.strictEqual(
			chips[7].getAttribute('data-sceditor-marker'),
			'[stat 99.8%]'
		);
		assert.ok(root.querySelector('.sceditor-structure-faq'));
		assert.ok(root.querySelector('.sceditor-structure-stats'));
		assert.strictEqual(
			root.querySelectorAll(':scope > p').length,
			0
		);
		assert.strictEqual(root.querySelector('pre').textContent, '[faq]');

		markers.expand(root);
		assert.strictEqual(root.querySelectorAll('.sceditor-marker').length, 0);
		assert.strictEqual(root.querySelectorAll('p').length, 2);
		assert.ok(root.querySelector('p').textContent.indexOf('[faq]') === 0);
		assert.ok(
			root.querySelector('p').textContent.indexOf('[/faq]') !== -1
		);
		assert.ok(root.textContent.indexOf('[stat 99.8%]') !== -1);
		assert.ok(root.textContent.indexOf('[q]Как хранить?[/q]') !== -1);
		assert.strictEqual(root.innerHTML.indexOf('class=""'), -1);
		assert.strictEqual(root.innerHTML.indexOf('<p>[q]'), -1);
	}
);


QUnit.test('protect() splits a saved faq paragraph into one structure',
	function (assert) {
		var root = document.createElement('div');
		var box;

		root.innerHTML = '<p>\n\t[faq]\n\t\t[q]Как хранить?[/q]\n\t\t' +
			'[a]В сухом месте.[/a]\n\t[/faq]\n</p>';
		markers.protect(root, markers.enabled('faq'));
		box = root.querySelector('.sceditor-structure-faq');

		assert.ok(box);
		assert.strictEqual(root.querySelectorAll(':scope > p').length, 0);
		assert.strictEqual(box.querySelectorAll('p').length, 4);

		markers.expand(root);
		assert.strictEqual(root.querySelectorAll('p').length, 1);
		assert.strictEqual(root.innerHTML.indexOf('<br'), -1);
		assert.ok(root.textContent.indexOf('[q]Как хранить?[/q]') !== -1);
	}
);


QUnit.test('expand() drops an empty faq pair and an empty stat',
	function (assert) {
		var root = document.createElement('div');

		root.innerHTML = '<p>[faq]</p>' +
			'<p>[q]Остаётся[/q]</p><p>[a]Да[/a]</p>' +
			'<p>[q][/q]</p><p>[a][/a]</p>' +
			'<p>[/faq]</p>' +
			'<p>[stats]</p>' +
			'<p>[stat 10]есть[/stat]</p>' +
			'<p>[stat 20][/stat]</p>' +
			'<p>[/stats]</p>';
		markers.protect(root, markers.enabled('faq,stats'));
		markers.expand(root);

		assert.ok(root.textContent.indexOf('[q]Остаётся[/q]') !== -1);
		assert.strictEqual(root.textContent.indexOf('[q][/q]'), -1);
		assert.ok(root.textContent.indexOf('[stat 10]есть[/stat]') !== -1);
		assert.strictEqual(root.textContent.indexOf('[stat 20]'), -1);
		assert.strictEqual(root.innerHTML.indexOf('class=""'), -1);
	}
);


QUnit.test('protect() joins a faq split by Enter',
	function (assert) {
		var root = document.createElement('div');
		var box;

		root.innerHTML = '<p>[faq][q]Как храни</p>' +
			'<p>ть смесь?[/q]</p>' +
			'<p>[a]В сухом месте.[/a]</p>' +
			'<p class="sceditor-structure-edge">[/faq]</p>';
		markers.protect(root, markers.enabled('faq'));
		box = root.querySelector('.sceditor-structure-faq');

		assert.ok(box);
		assert.ok(box.textContent.indexOf('Как хранить смесь?') !== -1);
		assert.strictEqual(root.querySelectorAll(':scope > p').length, 0);

		markers.expand(root);
		markers.clearBlockLabels(root);
		assert.strictEqual(root.querySelectorAll('p').length, 1);
		assert.strictEqual(
			root.innerHTML.indexOf('sceditor-structure-edge'),
			-1
		);
		assert.ok(root.textContent.indexOf('[q]Как хранить смесь?[/q]') !== -1);
	}
);


QUnit.test('protect() joins a stats block split by Enter',
	function (assert) {
		var root = document.createElement('div');
		var box;

		root.innerHTML = '<p>[stats][stat 125%]выгоды с н</p>' +
			'<p>ами[/stat]</p>' +
			'<p>[stat 99.8%]экономии на товарах[/stat]</p>' +
			'<p class="sceditor-structure-edge">[/stats]</p>';
		markers.protect(root, markers.enabled('stats'));
		box = root.querySelector('.sceditor-structure-stats');

		assert.ok(box);
		assert.ok(box.textContent.indexOf('выгоды с нами') !== -1);
		assert.strictEqual(root.querySelectorAll(':scope > p').length, 0);

		markers.expand(root);
		markers.clearBlockLabels(root);
		assert.strictEqual(root.querySelectorAll('p').length, 1);
		assert.strictEqual(
			root.innerHTML.indexOf('sceditor-structure-edge'),
			-1
		);
		assert.ok(
			root.textContent.indexOf('[stat 125%]выгоды с нами[/stat]') !== -1
		);
	}
);


QUnit.test('expand() keeps a formatted faq question',
	function (assert) {
		var root = document.createElement('div');
		var box;
		var text;

		root.innerHTML = '<p>[faq]</p>' +
			'<p>[q]<strong>Жирный вопрос</strong>[/q]</p>' +
			'<p>[a]Ответ[/a]</p>' +
			'<p>[/faq]</p>';
		markers.protect(root, markers.enabled('faq'));
		box = root.querySelector('.sceditor-structure-faq');
		text = box.querySelector('strong').firstChild;

		assert.strictEqual(markers.structureFrom(text, 'faq'), box);

		markers.expand(root);
		assert.ok(
			root.textContent.indexOf('[q]Жирный вопрос[/q]') !== -1
		);
	}
);


QUnit.test('product references stay atomic and preserve the model and id', function (assert) {
	var root = document.createElement('div');
	var enabled = markers.enabled('product');
	var source = '[product catalog.product 17]';

	root.innerHTML = '<p>' + source + '</p><pre>' + source + '</pre>';
	markers.protect(root, enabled);
	assert.strictEqual(root.querySelectorAll('[data-sceditor-marker]').length, 1);
	assert.strictEqual(root.querySelector('span').getAttribute('data-sceditor-marker'), source);
	markers.expand(root);
	assert.strictEqual(root.querySelector('p').textContent, source);
	assert.ok(markers.placeholders(source, enabled).includes('sceditor-marker-product'));
	assert.strictEqual(markers.placeholders(source, {}), source);
});

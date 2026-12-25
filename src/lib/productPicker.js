// The host supplies allowed models and a same-origin catalogue endpoint.
function load(editor, params) {
	var url = new URL(editor.opts.productUrl, window.location.href);

	if (url.origin !== window.location.origin) {
		return Promise.reject(new Error('Invalid product endpoint'));
	}
	url.search = params.toString();
	return fetch(url.href, { mode: 'same-origin' }).then(function (response) {
		if (!response.ok) {
			throw new Error('Product lookup failed');
		}
		return response.json();
	});
}

function insertProduct(editor, source) {
	var body = editor.getBody();
	var existing = Array.from(body.querySelectorAll('p'));
	var empty = existing.filter(function (p) {
		return !p.textContent.trim();
	});

	editor.wysiwygEditorInsertHtml('<p>' + source + '</p>');
	// A split at the end of a paragraph can leave a whitespace-only tail.
	body.querySelectorAll('.sceditor-block-product').forEach(function (block) {
		var tail = block.nextElementSibling;

		if (!existing.includes(block) && tail && tail.nextElementSibling &&
				tail.tagName === 'P' && !empty.includes(tail) &&
				!tail.children.length && !tail.textContent.trim()) {
			tail.remove();
		}
	});
}

export function productPicker(editor, content, chip) {
	var types = editor.opts.productTypes || {};
	var current = chip && chip.getAttribute('data-sceditor-marker')
		.slice(1, -1).split(' ');
	var select = document.createElement('select');
	var query = document.createElement('input');
	var results = document.createElement('div');
	var status = document.createElement('div');
	var timer;
	var serial = 0;

	content.innerHTML = '';
	content.className = 'sceditor-bbcode sceditor-products';
	select.setAttribute('aria-label', editor._('Object type'));
	Object.keys(types).forEach(function (key) {
		select.add(new Option(types[key], key));
	});
	if (current) {
		select.value = current[1];
		query.value = current[2];
	}
	query.type = 'text';
	query.placeholder = editor._('Name or ID');
	query.setAttribute('aria-label', query.placeholder);
	status.setAttribute('role', 'status');
	content.appendChild(select);
	content.appendChild(query);
	content.appendChild(status);
	content.appendChild(results);

	function choose(id) {
		var source = '[product ' + select.value + ' ' + id + ']';

		if (!/^[a-z_]\w*\.[a-z_]\w*$/i.test(select.value) ||
				!/^[1-9]\d{0,18}$/.test(id)) {
			return;
		}
		if (chip) {
			chip.setAttribute('data-sceditor-marker', source);
			chip.textContent = source;
			chip.dispatchEvent(new Event('input', { bubbles: true }));
		} else {
			insertProduct(editor, source);
		}
		editor.closeDropDown(true);
	}

	function search() {
		var request = ++serial;
		var term = query.value.trim();

		clearTimeout(timer);
		results.innerHTML = '';
		status.textContent = '';
		if (!select.value) {
			status.textContent = editor._('Unavailable');
			return;
		}
		if (!editor.opts.productUrl) {
			if (/^[1-9]\d{0,18}$/.test(term)) {
				add({ id: term, title: editor._('Insert') });
			}
			return;
		}
		status.textContent = '…';
		timer = setTimeout(function () {
			load(editor, new URLSearchParams({ model: select.value, q: term }))
				.then(function (data) {
					if (request === serial) {
						status.textContent = data.items.length ?
							'' : editor._('No results');
						data.items.forEach(add);
					}
				}).catch(function () {
					if (request === serial) {
						status.textContent = editor._('Unavailable');
					}
				});
		}, 180);
	}

	function add(item) {
		var option = document.createElement('button');

		option.type = 'button';
		option.textContent = '#' + item.id + ' · ' + item.title;
		option.onclick = function () {
			choose(item.id);
		};
		results.appendChild(option);
	}

	query.oninput = search;
	query.onkeydown = function (event) {
		if (event.key === 'Enter') {
			event.preventDefault();
			if (results.firstChild) {
				results.firstChild.click();
			}
		}
	};
	select.onchange = function () {
		query.value = '';
		search();
		query.focus();
	};
	search();
	setTimeout(function () {
		query.focus();
		query.select();
	}, 0);
}

export function productPreview(editor, doc, sanitize) {
	var nodes = doc.querySelectorAll('.sceditor-marker-product');
	var params = new URLSearchParams();

	if (!nodes.length || !editor.opts.productUrl) {
		return;
	}
	nodes.forEach(function (node, i) {
		if (i < 25) {
			params.append('card',
				node.querySelector('.sceditor-marker-num').textContent);
		}
	});
	load(editor, params).then(function (data) {
		nodes.forEach(function (node, i) {
			if (data.cards[i]) {
				node.outerHTML = sanitize(data.cards[i]);
			} else {
				node.textContent += ' · ' + editor._(i >= data.limit ?
					'Limit exceeded' : 'Unavailable');
			}
		});
	}).catch(function () {
		nodes.forEach(function (node) {
			node.textContent += ' · ' + editor._('Unavailable');
		});
	});
}

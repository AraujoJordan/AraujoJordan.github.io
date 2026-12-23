#!/usr/bin/env python3
"""Builds the site from src/. Python 3, no packages.

python3 build.py          writes index.html, 404.html and one page per language
python3 build.py --serve  does the same, then serves the folder on http://localhost:8080 the way GitHub Pages does
"""
import http.server
import json
import re
import sys
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITE = 'https://www.araujojordan.com'
# Address, lang attribute, own name, link preview locale. The ten most spoken languages (Ethnologue 2026).
LANGUAGES = [
    ('en', 'en', 'English', 'en_US'),
    ('zh', 'zh-Hans', '中文', 'zh_CN'),
    ('hi', 'hi', 'हिन्दी', 'hi_IN'),
    ('es', 'es', 'Español', 'es_LA'),
    ('ar', 'ar', 'العربية', 'ar_AR'),
    ('fr', 'fr', 'Français', 'fr_FR'),
    ('bn', 'bn', 'বাংলা', 'bn_IN'),
    ('pt', 'pt-BR', 'Português', 'pt_BR'),
    ('id', 'id', 'Bahasa Indonesia', 'id_ID'),
    ('ur', 'ur', 'اردو', 'ur_PK'),
]
RTL = {'ar', 'ur'}
CODES = [code for code, *_ in LANGUAGES]

# Picks the language the visitor chose before, or else the first one their device asks for that the site has.
PICK = '''function pickLanguage() {
        var known = %s, saved;
        try { saved = localStorage.getItem('language'); } catch (e) { /* Storage can be blocked. */ }
        if (known.indexOf(saved) >= 0) return saved;
        var wanted = navigator.languages || [navigator.language || 'en'];
        for (var i = 0; i < wanted.length; i++) {
          var code = wanted[i].toLowerCase().split('-')[0];
          if (known.indexOf(code) >= 0) return code;
        }
        return 'en';
      }''' % json.dumps(CODES)

DETECT = '''  <script>
    // The plain address has no language of its own, so it goes to the visitor's. Without scripts it stays in English.
    (function (root) {
      %s
      root.style.visibility = 'hidden';
      setTimeout(function () { root.style.visibility = ''; }, 2000); // Only seen if the next page never comes.
      location.replace('/' + pickLanguage() + location.search + location.hash);
    })(document.documentElement);
  </script>
''' % PICK


def load():
    texts = {code: json.loads((ROOT / f'src/lang/{code}.json').read_text('utf-8')) for code in CODES}
    marks = lambda text: sorted(re.findall(r'\{\w+\}|</?a>', text))
    for code, text in texts.items():
        wrong = sorted(set(texts['en']) ^ set(text)) or [k for k, v in text.items() if not v.strip() or marks(v) != marks(texts['en'][k])]
        if wrong:
            sys.exit(f'src/lang/{code}.json: check {", ".join(wrong)}')
    return texts


def claim(text):
    """The headline. Each language puts the two buttons where its own word order needs them."""
    before, middle, after = (escape(part) for part in re.split(r'\{android\}|\{ios\}', text))
    button = '<button type="button" class="word" data-set="{}" aria-pressed="false">{}</button>'
    attached = re.match(r'\S*', after)[0]  # A full stop or a word ending stays on the button's line.
    return (f'{before}<span class="platforms" id="platforms"><span class="thumb" aria-hidden="true"></span>'
            f'{button.format("android", "Android")}{middle}{button.format("ios", "iOS")}{attached}</span>{after[len(attached):]}')


def menu(current, label):
    name = next(own for code, _, own, _ in LANGUAGES if code == current)
    items = ''.join(
        f'          <li><a href="/{code}" lang="{tag}" hreflang="{code}"{" aria-current=\"page\"" if code == current else ""}>{own}</a></li>\n'
        for code, tag, own, _ in LANGUAGES)
    return (f'      <details class="lang" id="lang">\n        <summary aria-label="{escape(label)}: {name}"><svg class="icon" aria-hidden="true"><use href="#i-globe"/></svg></summary>\n'
            f'        <ul>\n{items}        </ul>\n      </details>\n')


def page(template, code, text, root=False):
    _, tag, _, locale = next(row for row in LANGUAGES if row[0] == code)
    alternates = ''.join(f'  <link rel="alternate" hreflang="{c}" href="{SITE}/{c}">\n' for c in CODES)
    special = {
        'lang': tag, 'dir': 'rtl' if code in RTL else 'ltr', 'locale': locale,
        'url': f'{SITE}/' if root else f'{SITE}/{code}',
        'preview': 'og.jpg' if code == 'en' else f'og-{code}.jpg',
        'detect': DETECT if root else '',
        'alternates': f'{alternates}  <link rel="alternate" hreflang="x-default" href="{SITE}/">\n',
        'menu': menu(code, text['nav.language']), 'claim': claim(text['claim']),
        'gap': '' if code == 'zh' else ' ',
    }

    def fill(match):
        key, _, link = match[1].partition('|')
        if key.startswith('!years'):
            start, end = key.split()[1:]
            return escape(text['apps.years'].replace('{from}', start).replace('{to}', end))
        if key.startswith('!'):
            return special[key[1:]]
        value = escape(text[key])
        return value.replace('&lt;a&gt;', link).replace('&lt;/a&gt;', '</a>') if link else value

    return re.sub(r'\{\{(.+?)\}\}', fill, template)


def build():
    texts = load()
    template = (ROOT / 'src/page.html').read_text('utf-8')
    for code in CODES:
        (ROOT / f'{code}.html').write_text(page(template, code, texts[code]), 'utf-8')
    (ROOT / 'index.html').write_text(page(template, 'en', texts['en'], root=True), 'utf-8')

    missing = {code: {'lang': tag, 'dir': 'rtl' if code in RTL else 'ltr', **{k: texts[code]['missing.' + k] for k in ('title', 'heading', 'text')}}
               for code, tag, *_ in LANGUAGES}
    lost = (ROOT / 'src/404.html').read_text('utf-8')
    lost = lost.replace('{{!pick}}', PICK).replace('{{!strings}}', json.dumps(missing, ensure_ascii=False).replace('<', '\\u003c'))
    (ROOT / '404.html').write_text(lost, 'utf-8')
    print(f'Built {len(CODES)} languages.')


class Pages(http.server.SimpleHTTPRequestHandler):
    """GitHub Pages answers /pt with pt.html, and anything unknown with 404.html."""
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT))

    def translate_path(self, path):
        found = super().translate_path(path)
        return found + '.html' if not Path(found).exists() and Path(found + '.html').is_file() and not path.split('?')[0].endswith('/') else found

    def send_error(self, code, *args):
        if code != 404:
            return super().send_error(code, *args)
        body = (ROOT / '404.html').read_bytes()
        self.send_response(404)
        self.send_header('Content-Type', 'text/html; charset=utf-8')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)


if __name__ == '__main__':
    build()
    if '--serve' in sys.argv:
        print('http://localhost:8080')
        http.server.ThreadingHTTPServer(('127.0.0.1', 8080), Pages).serve_forever()

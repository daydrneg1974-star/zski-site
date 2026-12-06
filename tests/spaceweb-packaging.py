"""Проверяет опциональную упаковку на тестовом счётчике без сетевых запросов."""
from pathlib import Path
import subprocess
import tempfile

ROOT = Path(__file__).resolve().parents[1]
STAGE = ['python3', '-B', str(ROOT / 'tools/stage.py')]
SPACEWEB = ['--server-preview-url', 'http://zski.ru.swtest.ru']
PAGES = ['index', 'prices', 'service', 'slopes', 'contacts', 'clients', 'intro', 'intro-3d']
OPTION = ['--spaceweb-analytics-counter', '123456789']

with tempfile.TemporaryDirectory(prefix='zski-test-') as temp:
    base = Path(temp)
    plain, opt_in, pages = (base / name for name in ('plain', 'opt-in', 'pages'))
    for dest, options in ((plain, SPACEWEB), (opt_in, SPACEWEB + OPTION),
                          (pages, ['--preview-url', 'https://example.invalid/zski'])):
        subprocess.run(STAGE + [str(dest)] + options, check=True, stdout=subprocess.DEVNULL)
        for name in PAGES:
            html = (dest / f'{name}.html').read_text(encoding='utf-8')
            assert 'mailto:' not in html and '<form' not in html and 'api/contact.php' not in html, name
            if name == 'contacts':
                assert 'СНТ Каменка 2' in html and 'tel:+79919377744' in html
            assert ('data-analytics-choice' in html) == (dest == opt_in and name != 'intro-3d'), name
            assert 'mc.yandex.ru' not in html, name
        assert (dest / 'js/analytics.js').exists() == (dest == opt_in)
        assert (dest / 'js/analytics-config.js').exists() == (dest == opt_in)
        assert (dest / 'css/analytics.css').exists() == (dest == opt_in)
    assert 'id="statistics"' in (opt_in / 'clients.html').read_text(encoding='utf-8')
    assert 'class="analytics-intro"' in (opt_in / 'intro.html').read_text(encoding='utf-8')
    assert '123456789' in (opt_in / 'js/analytics-config.js').read_text(encoding='utf-8')
    for args in (['--preview-url', 'https://example.invalid/zski'] + OPTION,
                 SPACEWEB + ['--spaceweb-analytics-counter', '00012']):
        rejected = base / 'rejected'
        result = subprocess.run(STAGE + [str(rejected)] + args, capture_output=True)
        assert result.returncode == 2 and not rejected.exists()
print('PASS: phone-only pages; optional SpaceWeb analytics; no analytics on GitHub Pages')

"""Восстанавливаемый слой статистики SpaceWeb; обычная сборка его не включает."""
from argparse import ArgumentTypeError
from hashlib import sha256
from pathlib import Path
import re

SOURCE = Path(__file__).with_name('spaceweb-analytics')
ANALYTICS_FILES = frozenset({
    'css/analytics.css', 'js/analytics.js', 'js/analytics-config.js',
})
ANALYTICS_PAGES = frozenset({
    'index', 'prices', 'service', 'slopes', 'contacts', 'clients', 'intro',
})


def analytics_counter(value):
    if not re.fullmatch(r'[1-9][0-9]{0,11}', value):
        raise ArgumentTypeError('Нужен публичный номер счётчика: от 1 до 12 цифр без ведущего нуля.')
    return value


def analytics_files(counter):
    counter = analytics_counter(counter)
    config = ("/* Публичный номер счётчика. Не помещать сюда токены и пароли. */\n"
              f'window.ZSKI_ANALYTICS = Object.freeze({{ enabled: true, counterId: "{counter}" }});\n')
    return {
        'css/analytics.css': (SOURCE / 'analytics.css').read_bytes(),
        'js/analytics.js': (SOURCE / 'analytics.js').read_bytes(),
        'js/analytics-config.js': config.encode('utf-8'),
    }


def add_analytics(html, page, assets):
    if page not in ANALYTICS_PAGES:
        return html

    def insert_before(text, marker, content):
        if text.count(marker) != 1:
            raise ValueError(f'{page}: ожидался один маркер {marker}')
        return text.replace(marker, content + marker, 1)

    def url(name):
        # Файлы меняются независимо от базовой сборки; не переиспользуем старый кэш.
        return f'{name}?v={sha256(assets[name]).hexdigest()[:12]}'

    html = insert_before(html, '</head>', f'<link rel="stylesheet" href="{url("css/analytics.css")}">\n')
    if page == 'clients':
        html = insert_before(html, '</main>', (SOURCE / 'notice.html').read_text(encoding='utf-8'))
    elif page == 'intro':
        if html.count('<body>') != 1:
            raise ValueError('intro: ожидался один тег <body>')
        html = html.replace('<body>', '<body class="analytics-intro">', 1)
    panel = (SOURCE / 'panel.html').read_text(encoding='utf-8')
    scripts = ''.join(
        f'<script src="{url(name)}" defer></script>\n'
        for name in ('js/analytics-config.js', 'js/analytics.js')
    )
    # Как на SpaceWeb: события выбора подключаются прежде скриптов страницы.
    marker = '<script src="js/data.js?' if '<script src="js/data.js?' in html else '<script src="js/intro.js?'
    return insert_before(html, marker, panel + scripts)

"""Единый явный список публичных файлов и проверка исходных путей."""
import json
from pathlib import Path, PurePosixPath

ROOT = Path(__file__).resolve().parents[1]
TOP_LEVEL = {'.nojekyll', '.htaccess', 'index.html', 'prices.html', 'service.html',
             'slopes.html', 'contacts.html', 'clients.html', 'intro.html',
             'intro-3d.html', 'robots.txt', 'sitemap.xml', 'sw.js'}
ASSET_TYPES = {'css': {'.css'}, 'fonts': {'.css', '.woff2'},
               'img': {'.jpg', '.jpeg', '.png', '.webp', '.svg'},
               'js': {'.js'}, 'video': {'.mp4', '.webm'}}
TEXT_ASSETS = {'js/vendor/three-LICENSE.txt', 'video/README.txt'}


def public_files():
    names = json.loads((ROOT / 'tools/public-files.json').read_text(encoding='utf-8'))
    if not isinstance(names, list) or not all(isinstance(n, str) for n in names):
        raise ValueError('Некорректный список публичных файлов')
    if len(names) != len(set(names)) or not TOP_LEVEL.issubset(names):
        raise ValueError('Дубли или неполный список страниц публикации')
    for name in names:
        relative = PurePosixPath(name)
        if relative.is_absolute() or '\\' in name or ':' in name or '..' in relative.parts or str(relative) != name:
            raise ValueError(f'Недопустимый путь: {name}')
        if name not in TOP_LEVEL and name not in TEXT_ASSETS:
            if len(relative.parts) < 2 or relative.suffix not in ASSET_TYPES.get(relative.parts[0], set()):
                raise ValueError(f'Недопустимый тип публичного файла: {name}')
            if any(part.startswith('.') for part in relative.parts):
                raise ValueError(f'Скрытый файл: {name}')
        path = ROOT
        for part in relative.parts:
            path = path / part
            if path.is_symlink() or path.is_junction():
                raise ValueError(f'Ссылка вместо исходного файла: {name}')
        if not path.is_file() or not path.resolve().is_relative_to(ROOT):
            raise ValueError(f'Файл отсутствует или вне проекта: {name}')
    return names

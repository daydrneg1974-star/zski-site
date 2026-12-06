#!/usr/bin/env python3
"""ZIP SpaceWeb из актуального stage.py; статический сайт без формы и PHP.

python -B tools/package_site.py --output outputs/deploy/ZSKI-SpaceWeb-DATE.zip
--production используется только для отдельно согласованного основного запуска.
--check-only проверяет содержимое пакета без создания ZIP.
"""
import argparse
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import zipfile
from publication import public_files
from spaceweb_analytics import ANALYTICS_FILES, analytics_counter

ROOT = Path(__file__).resolve().parents[1]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--production', action='store_true')
    parser.add_argument('--check-only', action='store_true')
    parser.add_argument('--spaceweb-analytics-counter', type=analytics_counter,
                        help='Явно включить статистику с согласованным публичным номером счётчика')
    args = parser.parse_args()
    if not args.check_only and not args.output:
        parser.error('--output обязателен для создания ZIP')
    output = args.output.resolve() if args.output else None
    manifest_path = output.with_suffix('.manifest.json') if output else None
    if not args.check_only and (output.exists() or manifest_path.exists()):
        parser.error('Выпуск уже существует. Старые файлы не перезаписываются.')
    approved = set(public_files())
    subprocess.run([sys.executable, '-B', str(ROOT / 'src/build.py'), '--check'], check=True, cwd=ROOT)
    with tempfile.TemporaryDirectory(prefix='zski-package-') as temporary:
        stage = Path(temporary) / 'public_html'
        command = [sys.executable, '-B', str(ROOT / 'tools/stage.py'), str(stage)]
        if not args.production:
            command += ['--server-preview-url', 'http://zski.ru.swtest.ru']
        if args.spaceweb_analytics_counter is not None:
            command += ['--spaceweb-analytics-counter', args.spaceweb_analytics_counter]
            approved.update(ANALYTICS_FILES)
        subprocess.run(command, check=True, cwd=ROOT)
        files = sorted(p for p in stage.rglob('*') if p.is_file())
        forbidden = {'docs', 'config', 'tests', '.git', '_archive', 'outputs', 'zski-private', '__pycache__'}
        manifest = []
        for path in files:
            relative = path.relative_to(stage)
            if path.is_symlink() or forbidden.intersection(relative.parts) or path.name.startswith('.env'):
                raise ValueError(f'Непубличный файл: {relative}')
            manifest.append({'path': relative.as_posix(), 'bytes': path.stat().st_size,
                             'sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
        names = {item['path'] for item in manifest}
        if names != approved:
            raise ValueError('Состав ZIP не совпал с разрешённым списком')
        if not args.production:
            html = (stage / 'contacts.html').read_text(encoding='utf-8')
            if '<form' in html or 'api/contact.php' in html:
                raise ValueError('В пакет попала удалённая форма')
        if args.check_only:
            print(f'Пакет проверен: {len(files)} файлов, режим ' + ('production' if args.production else 'server-preview'))
            return
        output.parent.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(output, 'x') as archive:
            for path in files:
                compression = zipfile.ZIP_STORED if path.suffix.lower() in {'.mp4', '.webm', '.jpg', '.png', '.webp', '.woff2'} else zipfile.ZIP_DEFLATED
                archive.write(path, 'public_html/' + path.relative_to(stage).as_posix(), compress_type=compression)
        with zipfile.ZipFile(output) as archive:
            if archive.testzip() is not None:
                raise ValueError('Ошибка целостности ZIP')
        manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + chr(10), encoding='utf-8')
        print(json.dumps({'zip': str(output), 'files': len(files), 'bytes': output.stat().st_size,
                          'sha256': hashlib.sha256(output.read_bytes()).hexdigest()}, ensure_ascii=False))


if __name__ == '__main__':
    main()

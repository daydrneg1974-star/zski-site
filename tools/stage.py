#!/usr/bin/env python3
"""Создать каталог публикации или закрытую от индексации версию просмотра."""
import argparse
import re
import shutil
from pathlib import Path
from publication import public_files
from spaceweb_analytics import ANALYTICS_FILES, analytics_counter, analytics_files, add_analytics

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser()
parser.add_argument("destination", type=Path)
preview = parser.add_mutually_exclusive_group()
preview.add_argument("--preview-url", help="Статический просмотр GitHub Pages")
preview.add_argument("--server-preview-url", help="Статический просмотр на SpaceWeb с .htaccess")
parser.add_argument("--spaceweb-analytics-counter", type=analytics_counter,
                    help="Явно включить статистику для пакета SpaceWeb с согласованным публичным номером счётчика")
args = parser.parse_args()
if args.preview_url is not None and args.spaceweb_analytics_counter is not None:
    parser.error("Статистика запрещена в превью GitHub Pages.")
preview_url = args.preview_url or args.server_preview_url
destination = args.destination.resolve()
if destination == ROOT or ROOT in destination.parents:
    raise SystemExit("Каталог публикации должен находиться за пределами репозитория.")
if destination.exists() and any(destination.iterdir()):
    raise SystemExit("Используйте новый пустой каталог, чтобы не опубликовать посторонние файлы.")
names = public_files()  # Проверить всё до копирования.
destination.mkdir(parents=True, exist_ok=True)
pages = ("index", "prices", "service", "slopes", "contacts", "clients", "intro", "intro-3d")
analytics = analytics_files(args.spaceweb_analytics_counter) if args.spaceweb_analytics_counter is not None else {}
for name in pages:
    html = (ROOT / (name + ".html")).read_text(encoding="utf-8")
    if preview_url:
        html = re.sub(r'<meta\s+name="robots"[^>]*>\s*', "", html)
        html = html.replace("<head>", '<head>\n<meta name="robots" content="noindex,nofollow">', 1)
        html = html.replace("https://zski.ru", preview_url.rstrip("/"))
    if analytics:
        html = add_analytics(html, name, analytics)
    (destination / (name + ".html")).write_text(html, encoding="utf-8", newline="\n")
for name in names:
    if name in {n + '.html' for n in pages} or name in {'robots.txt', 'sitemap.xml', '.htaccess'}:
        continue
    target = destination / name
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / name, target)
for name, data in analytics.items():
    (destination / name).write_bytes(data)
if preview_url:
    (destination / "robots.txt").write_text("User-agent: *\nDisallow: /\n")
    # Пустая карта заменяет старую при обновлении временного хостинга поверх файлов.
    if preview_url:
        (destination / "sitemap.xml").write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"/>\n')
else:
    for name in ("robots.txt", "sitemap.xml"):
        shutil.copyfile(ROOT / name, destination / name)
if not args.preview_url:
    # Сохраняем согласованную конфигурацию кэша SpaceWeb при полном выпуске.
    if (ROOT / ".htaccess").is_file():
        shutil.copyfile(ROOT / ".htaccess", destination / ".htaccess")
expected = set(names) - ({'.htaccess'} if args.preview_url else set())
if analytics:
    expected.update(ANALYTICS_FILES)
actual = {p.relative_to(destination).as_posix() for p in destination.rglob('*') if p.is_file()}
if actual != expected:
    raise SystemExit('Состав публикации не совпал с разрешённым списком.')
print(destination)

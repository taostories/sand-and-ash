"""Build the standalone opening page. Run after editing page.template.html, CSS or JS.

Usage: py build_page.py [--offline archive.zip]
"""
import argparse
import base64
import io
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from PIL import Image

ROOT = Path(__file__).resolve().parent


def data_url(data):
    return "data:image/webp;base64," + base64.b64encode(data).decode("ascii")


def cover_image(path):
    image = Image.open(ROOT / path)
    image.thumbnail((190, 270) if "群像/" in path else (420, 240), Image.Resampling.LANCZOS)
    stream = io.BytesIO()
    image.save(stream, "WEBP", quality=70, method=6)
    return data_url(stream.getvalue())


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def build():
    html = read("page.template.html")
    css_link = r'<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">'
    html = re.sub(css_link, lambda m: "<style>\n" + read(m[1]) + "\n</style>", html)
    script_tag = r'<script defer src="([^"?]+)(?:\?[^"]*)?"></script>'
    scripts = [read(path) for path in re.findall(script_tag, html)]
    html = re.sub(script_tag + "\n", "", html)
    urls = {}
    for path in sorted(set(re.findall(r'(?:src="|url\(")(封面/[^"?]+\.webp)', html))):
        if "终幕" in path:
            continue
        urls[path] = cover_image(path)
    # Share each title bitmap between its visible image and the CSS ink masks.
    for path, url in urls.items():
        if f'src="{path}"' in html and f'url("{path}")' in html:
            variable = "--sand-ink" if "砂烬" in path else "--english-ink"
            html = html.replace(f'url("{path}")', f'var({variable})')
            html = html.replace(f'src="{path}"', f'src="{url}" data-full="{path}"')
            selector = "#cover h1 img" if variable == "--sand-ink" else "#cover .english img"
            image_src = f'document.querySelector("{selector}").src'
            scripts.append(
                f'document.documentElement.style.setProperty("{variable}", '
                f'"url(" + {image_src} + ")");'
            )
        else:
            html = html.replace(f'src="{path}"', f'src="{url}" data-full="{path}"')
            html = html.replace(f'url("{path}")', f'url("{url}")')
    opening = "背景/01-西行山道.webp"
    js = "\n".join(scripts).replace('"'+opening+'"', json.dumps(cover_image(opening)))
    assert "</script" not in js.lower()
    html = html.replace("</html>", "<script>\n" + js + "\n</script>\n</html>")
    (ROOT / "index.html").write_text(html, encoding="utf-8")


def offline(archive):
    # Runtime paths only. Exclude source PNGs, drafts and earlier art.
    reader = read("reader.js")
    scenes = json.loads(re.search(r'const sceneFiles = (\[.*?\]);', reader, re.S)[1])
    people = json.loads(re.search(r'const portraitFiles = (\{.*?\});', reader, re.S)[1])
    frames = json.loads(read("道具/frames.js").split("const propFrames = ")[1].strip().rstrip(";"))
    files = {"index.html"}
    files.update(re.findall(r'data-full="([^"]+)"',read("index.html")))
    files.update("背景/" + name + ".webp" for name in scenes)
    files.update("人物/" + name for name in people.values())
    files.update("道具/" + frame[0] + ".webp" for frame in frames.values())
    files.update(re.findall(r'url\("([^"?]+\.webp)',read("activities.css")+read("page.template.html")))
    files.update(p.relative_to(ROOT).as_posix() for p in (ROOT / "音乐").glob("*.ogg"))
    with ZipFile(archive, "w", ZIP_DEFLATED) as package:
        for path in sorted(files):
            package.write(ROOT / path, path)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", type=Path)
    options = parser.parse_args()
    build()
    if options.offline:
        offline(options.offline)

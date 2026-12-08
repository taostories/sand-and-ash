"""Build the standalone opening page. Run after editing page.template.html, CSS or JS.

Usage: py build_page.py [--offline archive.zip]
"""
import argparse
import base64
import json
import re
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parent


def data_url(data):
    return "data:image/webp;base64," + base64.b64encode(data).decode("ascii")


def read(path):
    return (ROOT / path).read_text(encoding="utf-8-sig")


def build():
    html = read("page.template.html")
    css_link = r'<link rel="stylesheet" href="([^"?]+)(?:\?[^"]*)?">'
    html = re.sub(css_link, lambda m: "<style>\n" + read(m[1]) + "\n</style>", html)
    script_tag = r'<script defer src="([^"?]+)(?:\?[^"]*)?"></script>'
    scripts = [read(path) for path in re.findall(script_tag, html)]
    html = re.sub(script_tag + "\n", "", html)
    for path in ("封面/砂金河湾.webp", "封面/四折药方.webp"):
        html = html.replace(f'url("{path}")', f'url("{data_url((ROOT / path).read_bytes())}")')
    # Embed the two sharp title images once so the menu can paint immediately.
    for path, selector, variable in (
        ("封面/砂烬-疏排-web.webp", "#cover h1 img", "--sand-ink"),
        ("封面/sand-and-ash-spaced-web.webp", "#cover .english img", "--english-ink"),
    ):
        url = data_url((ROOT / path).read_bytes())
        html = html.replace(f'src="{path}"', f'src="{url}"')
        html = html.replace(f'url("{path}")', f'var({variable})')
        scripts.append(f'document.documentElement.style.setProperty("{variable}", '
                       f'"url(" + document.querySelector("{selector}").src + ")");')
    opening = "背景/01-西行山道.webp"
    js = "\n".join(scripts).replace('"'+opening+'"', json.dumps(data_url((ROOT / opening).read_bytes())))
    assert "</script" not in js.lower()
    html = html.replace("</html>", "<script>\n" + js + "\n</script>\n</html>")
    (ROOT / "index.html").write_text(html, encoding="utf-8")


def offline(archive):
    # Runtime paths only. Exclude source PNGs, drafts and earlier art.
    reader = read("reader.js")
    scenes = json.loads(re.search(r'const sceneFiles = (\[.*?\]);', reader, re.S)[1])
    people = json.loads(re.search(r'const portraitFiles = (\{.*?\});', reader, re.S)[1])
    frames = json.loads(read("道具/frames.js").split("const propFrames = ")[1].strip().rstrip(";"))
    files = {"index.html", "音效/帐内闷响.wav"}
    files.update(re.findall(r'(?:src="|url\(")(封面/[^"?]+\.webp)', read("index.html")))
    files.update(re.findall(r'srcset="(封面/[^"]+?\.webp) 2x"', read("index.html")))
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

"""Packs the Discoteca TV app (Samsung Tizen) into dist/Discoteca-tv.wgt, unsigned.

    python tv/build.py https://your-site.workers.dev

Without an argument it reads the address from tv/site.local (one line, not in git).
TizenBrew Installer signs the package with the TV's Samsung certificate when it installs it (2023 and newer TVs).
"""
import os
import re
import sys
import xml.dom.minidom
import zipfile
from urllib.parse import urlparse

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(os.path.dirname(HERE), 'dist', 'Discoteca-tv.wgt')
TEMPLATES = ('config.xml', 'index.html')
FILES = ('icon.png',)


def site_address():
    if len(sys.argv) > 1:
        site = sys.argv[1]
    else:
        local = os.path.join(HERE, 'site.local')
        if not os.path.exists(local):
            sys.exit('Pass your site address, e.g.: python tv/build.py https://discoteca.example.workers.dev')
        with open(local, encoding='utf-8') as f:
            site = f.read().strip()
    site = site.rstrip('/')
    parsed = urlparse(site)
    if parsed.scheme != 'https' or not parsed.hostname:
        sys.exit('The address must start with https:// (got %r)' % site)
    return site, parsed.hostname


def main():
    site, host = site_address()
    filled = {}
    for name in TEMPLATES:
        with open(os.path.join(HERE, name), encoding='utf-8') as f:
            filled[name] = f.read().replace('__SITE__', site).replace('__HOST__', host)
    xml.dom.minidom.parseString(filled['config.xml'].encode('utf-8'))  # a broken manifest only fails on the TV otherwise
    app_id = re.search(r'<tizen:application id="([^"]+)"', filled['config.xml']).group(1)
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with zipfile.ZipFile(OUT, 'w', zipfile.ZIP_DEFLATED) as z:
        for name, text in filled.items():
            z.writestr(name, text)
        for name in FILES:
            z.write(os.path.join(HERE, name), name)
    print('Built %s for %s (%s, %d KB, not signed)' % (os.path.relpath(OUT), site, app_id, os.path.getsize(OUT) // 1024))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""Builds catalog.json, the list of apps that TV Store shows.

Own apps come from the APK files in apps/. The rest come from F-Droid's signed index, limited to
versions that run on an Android 4.4 TV with a 32-bit ARM chip.

Usage: build_catalog.py --base-url URL_OF_THIS_FOLDER
Needs a JDK and the Android SDK build tools (ANDROID_HOME).
"""
import argparse
import datetime
import hashlib
import html
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.request
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SDK = 19
ABIS = {'armeabi-v7a', 'armeabi'}
FDROID = 'https://f-droid.org'
FDROID_KEY = '43238D512C1E5EB2D6569F4A3AFBF5523418B82E0A3ED1552770ABB9A9C9CCAB'

# Shown first in the store, in this order. An app that F-Droid no longer has is skipped.
PICKS = [
    'app.smarttube.fdroid', 'org.videolan.vlc', 'net.programmierecke.radiodroid2',
    'ch.ulys.k19player', 'com.retroarch', 'com.limelight', 'free.rm.skytube.legacy.oss',
    'com.amaze.filemanager', 'com.ghostsq.commander', 'org.mozilla.fennec_fdroid',
    'com.MarcosDiez.shareviahttp', 'org.primftpd', 'com.srkovnar.legacyphotoframe',
    'org.ppsspp.ppsspp', 'ch.blinkenlights.android.vanilla', 'org.droidupnp',
    'net.reichholf.dreamdroid', 'de.badaix.snapcast', 'org.scummvm.scummvm',
]

# The first match wins. F-Droid has over a hundred categories, too many for a TV menu.
CATEGORIES = [
    ('games', r'Game|Emulator|Dice|Puzzle'),
    ('music', r'Music|Radio|Podcast|Audiobook'),
    ('video', r'Media Player|Cast|Gallery|Multimedia'),
    ('internet', r'Internet|Browser|News|Forum|Social|Messaging|Weather|Download'),
    ('learning', r'Education|Reading|Reader|Dictionary|Writing|Translation|Religion'),
    ('tools', r'.'),
]
# Of no use on a TV
SKIP_CATEGORIES = {
    'Phone & SMS', 'Navigation', 'Location Tracker & Sharer', 'Public Transport', 'Camera',
    'Sports & Health', 'Health Manager', 'Workout', 'Wallet', 'Icon Pack',
}
SKIP_FEATURES = re.compile(r'hardware\.(telephony|camera|location|sensor|nfc|touchscreen\.multitouch|type\.watch)')
SKIP_FLAGS = {'KnownVuln', 'DisabledAlgorithm'}


def fetch(url, path):
    request = urllib.request.Request(url, headers={'User-Agent': 'tv-store-catalog'})
    with urllib.request.urlopen(request, timeout=300) as reply, open(path, 'wb') as out:
        while chunk := reply.read(1 << 20):
            out.write(chunk)


def read_index(section, folder):
    """Returns F-Droid's index. A small file signed with F-Droid's own key vouches for it."""
    entry = folder / f'{section}.jar'
    index = folder / f'{section}.json'
    if not entry.exists():
        fetch(f'{FDROID}/{section}/entry.jar', entry)
    check = subprocess.run(['jarsigner', '-verify', str(entry)], capture_output=True, text=True)
    cert = subprocess.run(['keytool', '-printcert', '-jarfile', str(entry)],
                          capture_output=True, text=True)
    keys = {k.replace(':', '') for k in re.findall(r'SHA256: ([0-9A-F:]{95})', cert.stdout)}
    if 'jar verified.' not in check.stdout or keys != {FDROID_KEY}:
        sys.exit(f'{section}: not signed by F-Droid. {check.stdout.strip()[:300]} {keys}')
    with zipfile.ZipFile(entry) as z:
        expected = json.loads(z.read('entry.json'))['index']
    if not index.exists():
        fetch(f'{FDROID}/{section}{expected["name"]}', index)
    data = index.read_bytes()
    if hashlib.sha256(data).hexdigest() != expected['sha256']:
        sys.exit(f'{section}: the index does not match its signature')
    return json.loads(data)


def runs_on_tv(version):
    manifest = version['manifest']
    native = manifest.get('nativecode')
    return (manifest.get('usesSdk', {}).get('minSdkVersion', 1) <= SDK
            <= manifest.get('maxSdkVersion', 99)
            and (not native or ABIS & set(native)))


def code(version):
    return version['manifest'].get('versionCode', 0)


def english(texts):
    texts = texts or {}
    return texts.get('en-US') or texts.get('en') or next(iter(texts.values()), '')


def clean(text, limit):
    text = html.unescape(re.sub(r'<[^>]+>', '', text or ''))
    text = re.sub(r'[ \t]+', ' ', re.sub(r'\n\s*\n+', '\n', text)).strip()
    return text if len(text) <= limit else text[:limit].rsplit(' ', 1)[0] + '…'


def category(names, summary):
    joined = '|'.join(names) + '|'
    found = next(key for key, pattern in CATEGORIES if re.search(pattern, joined))
    if found == 'video' and re.search(r'music|audio', summary, re.I) \
            and not re.search(r'video', summary, re.I):
        return 'music'
    return found


def fdroid_apps(folder):
    found, icons = {}, {}
    # The archive holds older versions. For many apps those are the last ones that run on 4.4.
    for section in ('archive', 'repo'):
        packages = read_index(section, folder)['packages']
        icons.update((p, f'{FDROID}/{section}{urllib.request.quote(english(e["metadata"]["icon"])["name"])}')
                     for p, e in packages.items() if e['metadata'].get('icon'))
        for package, entry in packages.items():
            fits = [v for v in entry['versions'].values() if runs_on_tv(v)]
            if not fits:
                continue
            best = max(fits, key=code)
            if package not in found or code(best) >= code(found[package][1]):
                found[package] = (section, best, entry['metadata'])

    result = []
    for package, (section, version, app) in found.items():
        names = app.get('categories', [])
        manifest = version['manifest']
        features = ' '.join(f['name'] for f in manifest.get('features', []))
        if package not in PICKS and (
                SKIP_CATEGORIES & set(names) or SKIP_FEATURES.search(features)):
            continue
        if SKIP_FLAGS & set(version.get('antiFeatures', {})):
            continue
        result.append({
            'package': package,
            'name': clean(english(app.get('name')) or package, 60),
            'summary': clean(english(app.get('summary')), 100),
            'description': clean(english(app.get('description')), 350),
            'category': category(names, english(app.get('summary'))),
            'version': manifest.get('versionName', ''),
            'code': code(version),
            'date': datetime.datetime.fromtimestamp(
                version['added'] / 1000, datetime.timezone.utc).strftime('%Y-%m'),
            'size': version['file']['size'],
            'sha256': version['file']['sha256'],
            'url': f'{FDROID}/{section}{urllib.request.quote(version["file"]["name"])}',
            'icon': icons.get(package, ''),
            **({'pick': PICKS.index(package) + 1} if package in PICKS else {}),
        })
    return result


def aapt():
    tools = Path(os.environ['ANDROID_HOME']) / 'build-tools'
    newest = max(tools.iterdir(), key=lambda p: [int(n) for n in re.findall(r'\d+', p.name)])
    return newest / 'aapt'


def own_apps(base_url):
    notes = json.loads((ROOT / 'apps/apps.json').read_text())
    icons = ROOT / 'icons'
    icons.mkdir(exist_ok=True)
    newest = {}
    for apk in sorted((ROOT / 'apps').glob('*.apk')):
        text = subprocess.run([aapt(), 'dump', 'badging', apk], capture_output=True, text=True).stdout
        head = re.search(r"package: name='([^']+)' versionCode='(\d+)' versionName='([^']*)'", text)
        if not head:
            sys.exit(f'{apk.name}: not a readable APK')
        package, code, version = head[1], int(head[2]), head[3]
        min_sdk = re.search(r"sdkVersion:'(\d+)'", text)
        if min_sdk and int(min_sdk[1]) > SDK:
            print(f'{apk.name}: skipped, needs Android API {min_sdk[1]}')
            continue
        if package in newest and newest[package]['code'] >= code:
            continue
        note = notes.get(package, {})
        label = re.search(r"application-label:'([^']*)'", text)
        icon = ''
        pictures = [p for p in re.findall(r"application-icon-\d+:'([^']+)'", text)
                    if p.endswith(('.png', '.webp'))]
        if pictures:
            with zipfile.ZipFile(apk) as z:
                (icons / f'{package}.png').write_bytes(z.read(pictures[-1]))
            icon = f'{base_url}/icons/{package}.png'
        data = apk.read_bytes()
        newest[package] = {
            'package': package,
            'name': note.get('name') or (label[1] if label else package),
            'summary': note.get('summary', ''),
            'description': note.get('description', ''),
            'category': note.get('category', 'tools'),
            'version': version,
            'code': code,
            'size': len(data),
            'sha256': hashlib.sha256(data).hexdigest(),
            'url': f'{base_url}/apps/{urllib.request.quote(apk.name)}',
            'icon': icon,
            'own': True,
        }
    return list(newest.values())


def main():
    options = argparse.ArgumentParser()
    options.add_argument('--base-url', required=True)
    options.add_argument('--index-folder', help='keep F-Droid indexes here and reuse them')
    args = options.parse_args()
    own = own_apps(args.base_url.rstrip('/'))
    with tempfile.TemporaryDirectory() as temp:
        folder = Path(args.index_folder or temp)
        others = fdroid_apps(folder)
    if len(others) < 500:
        sys.exit(f'Only {len(others)} F-Droid apps: something is wrong, keeping the old catalog')
    mine = {a['package'] for a in own}
    apps = own + sorted((a for a in others if a['package'] not in mine),
                        key=lambda a: (a.get('pick', 999), a['name'].lower()))
    lines = ',\n'.join(json.dumps(a, ensure_ascii=False, separators=(',', ':')) for a in apps)
    today = datetime.date.today().isoformat()
    (ROOT / 'catalog.json').write_text(
        f'{{"format":1,"updated":"{today}","apps":[\n{lines}\n]}}\n', encoding='utf-8')
    print(f'{len(own)} own apps, {len(others)} from F-Droid')


if __name__ == '__main__':
    main()

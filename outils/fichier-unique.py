#!/usr/bin/env python3
"""Fabrique Maree-basse.html : tout le jeu dans un seul fichier. Avant : npm install"""
import base64, glob, os, re, subprocess
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
subprocess.run('npx esbuild outils/tout.js --bundle --format=iife --target=es2022 --alias:three=./js/three.module.min.js --charset=utf8 --outfile=outils/jeu.js --log-level=warning', shell=True, check=True)
lire = lambda p: open(p, encoding='utf-8').read()
h, js = lire('index.html'), lire('outils/jeu.js').replace('</script', '<\\/script')
h = h.replace('<link rel="stylesheet" href="style.css">', '<style>' + lire('style.css') + '</style>')
h = re.sub(r'<script type="importmap">.*?</script>', '', h)
h = re.sub(r'<script src="js/peerjs.min.js"></script>\s*<script>.*?</script>', '', h, flags=re.S)
d = '<script type="application/json" id="geo">' + lire('m/geometrie.json') + '</script>\n'
for f in sorted(glob.glob('m/*.webp')):
    d += f'<script type="text/plain" data-f="m/{os.path.basename(f)}">' + base64.b64encode(open(f, 'rb').read()).decode() + '</script>\n'
a = '<script type="module" src="js/main.js"></script>'
assert a in h
open('Maree-basse.html', 'w', encoding='utf-8').write(h.replace(a, d + '<script>' + js + '</script>'))
print('Maree-basse.html :', round(os.path.getsize('Maree-basse.html') / 1e6, 1), 'Mo')

from pathlib import Path
import re, json, hashlib

root = Path.cwd()
out = root / 'planning/roadmap/drafts/1.8.24'
files = sorted(out.glob('576*.md'))
assert len(files) == 30, len(files)
headers = ['Status', 'Id', 'Release', 'Lane', 'Model', 'Size', 'Owns', 'Must-not-touch', 'Tests', 'Depends', 'Output']
texts, graph = {}, {}
for n, p in enumerate(files, 576001):
    assert p.name.startswith(str(n)+'-'), p.name
    text = p.read_text(encoding='utf-8')
    h = {}
    for key in headers:
        m = re.search(r'^'+re.escape(key)+r': (.+)$', text, re.M)
        assert m, (p.name, key)
        h[key] = m[1]
    assert h['Status'] == 'draft'
    assert h['Lane'] == 'A'
    assert h['Model'] in ['sonnet', 'haiku']
    assert h['Id'] not in texts, h['Id']
    texts[h['Id']] = text
    graph[h['Id']] = h['Depends'].split(', ')
    for checkpoint in [1,2,3]:
        assert re.search(r'^'+str(checkpoint)+r'\. .*Done when',text,re.M), (p.name, checkpoint)
    assert '## Commit rule' in text
    for token in ['source-acceptance.txt', 'DEFERRED-FEATURES', 'G-MIGRATE', 'T03', 'I04', 'E03/E06', 'CPU', 'docs/help', 'workArea', 'protected', 'Windows/macOS/Linux']:
        assert token.lower() in text.lower(), (p.name, token)
seen, active = set(), set()
def walk(node):
    assert node not in active, ('cycle', node)
    if node in seen: return
    active.add(node)
    for dep in graph[node]:
        if node == 'PQ8-refresh':
            assert dep.startswith('QA-1.8.23 ')
        else:
            assert dep in texts, (node, dep)
            walk(dep)
    active.remove(node)
    seen.add(node)
for node in graph: walk(node)
assert 'Kind: release\nVersion: 1.8.24' in texts['R-release-1.8.24']
print('PASS: 30 sequential draft tasks; 11 headers each; 90 numbered done-when checkpoints; unique/resolved acyclic IDs; commit rules.')
manifest = json.loads((out/'source-manifest.json').read_text(encoding='utf-8'))
for item in manifest:
    original = (root/item['source']).read_bytes()
    snapshot = (out/item['snapshot']).read_bytes()
    assert original == snapshot, item['source']
    assert hashlib.sha256(snapshot).hexdigest() == item['sha256'], item['source']
print(f'PASS: {len(manifest)} byte-exact source snapshots match current originals and SHA256 manifest.')
overview = (out/'00-overview.md').read_text(encoding='utf-8')
for token in ['IS-5','IM-4','IM-8','IM-9','IG-3','IG-10','IG-13','IG2-1','IG2-2','IG2-3','PQ-8','PQ-3','PQ-4','PQ-7','I04','T03','Proposed split']:
    assert token in overview, token
print('PASS: overview routes all 10 release feature IDs plus hygiene/help/i18n/demo/readiness; three-slice proposal preserves gates.')

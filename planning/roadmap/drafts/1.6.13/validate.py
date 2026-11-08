from pathlib import Path
import re,json,csv,hashlib,subprocess
r=Path.cwd();o=r/'planning/roadmap/drafts/1.6.13';files=sorted(o.glob('[0-9][0-9][0-9][0-9]-*.md'));ids=set()
for f in files:
 t=f.read_text(encoding='utf-8');ids.add(re.search(r'^Id: (.+)$',t,re.M)[1])
 for h in ['Status','Id','Release','Lane','Owns','Must-not-touch','Tests','Depends','Size','Model','Output']:
  assert re.search('^'+h+': .+',t,re.M),(f,h)
 assert all(re.search('^'+str(n)+r'\. .*Done when',t,re.M) for n in [1,2,3]),f
 assert 'Commit rule:' in t and 'Lane: A' in t and 'Status: draft' in t,f
 assert 3701<=int(f.name[:4])<=3799,f
assert len(ids)==len(files)==82
c=json.loads((o/'coverage.json').read_text());rows=list(csv.DictReader((o/'inventory-scope.csv').open(encoding='utf-8',newline='')))
assert all(x['Feature ID'] in c for x in rows)
assert all(id in ids for v in c.values() for id in v.split())
sources=json.loads((o/'source-manifest.json').read_text());ledger=(o/'source-acceptance.txt').read_text(encoding='utf-8')
for x in sources:
 b=(r/x['path']).read_bytes();assert hashlib.sha256(b).hexdigest()==x['sha256'],('hash',x['path']);assert b.decode('utf-8-sig').replace('\r\n','\n').replace('\r','\n') in ledger,('text',x['path'])
tracked=subprocess.check_output(['git','status','--porcelain'],text=True);assert not tracked,tracked
result=f'PASS: {len(files)} unique draft tasks: full headers, numbered done-when checkpoints, commit rules, Lane A/draft status, range3701..3799.\nPASS: {len(rows)}/{len(rows)} scoped inventory rows mapped to existing task IDs.\nPASS: {len(sources)}/{len(sources)} source SHA-256 hashes and verbatim ledger texts match.\nPASS: git status --porcelain empty; no tracked files changed.\n'
print(result)
(o/'validation-output.txt').write_text(result,encoding='utf-8')

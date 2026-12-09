import os, re, sys, json
ROOT=sys.argv[1] if len(sys.argv)>1 else '.'
EXTS=['.ts','.tsx','.js','.jsx','.json','.mjs','.cjs']
def resolve(imp, spec):
    if spec.startswith('src/'):
        p=os.path.normpath(os.path.join(ROOT, spec[4:].lstrip('/')))
    elif spec.startswith('.'):
        p=os.path.normpath(os.path.join(os.path.dirname(imp), spec))
    else:
        return None
    return p
def exists(p):
    if os.path.isfile(p): return True
    base,ext=os.path.splitext(p)
    if ext in ('.js','.jsx','.mjs','.cjs'):
        for e in ('.ts','.tsx','.d.ts','.js','.jsx'):
            if os.path.isfile(base+e): return True
    for e in EXTS:
        if os.path.isfile(p+e): return True
    for i in ('index.ts','index.tsx','index.js','index.jsx'):
        if os.path.isfile(os.path.join(p,i)): return True
    return False

imp_re=re.compile(r'''(?m)^\s*import\s+(?:type\s+)?(.+?)\s+from\s+['"]([^'"]+)['"]''', re.S)
exp_re=re.compile(r'''(?m)^\s*export\s+(?:type\s+)?(?:\*|\{[^}]*\})\s+from\s+['"]([^'"]+)['"]''', re.S)
req_re=re.compile(r'''(?:require|import)\(\s*['"]([^'"]+)['"]\s*\)''')

missing={}  # target -> {'names':set,'default':bool,'ns':bool}
def add(target, clause='', kind='import'):
    rec=missing.setdefault(target, {'names':set(),'default':False,'ns':False})
    if not clause: return
    clause=clause.strip()
    if re.search(r'\*\s+as\s+[\w$]+', clause): rec['ns']=True
    m=re.match(r'([A-Za-z_$][\w$]*)\s*(,|$)', clause)
    if m and not clause.startswith('{'):
        rec['default']=True
    m2=re.search(r'\{([^}]*)\}', clause, re.S)
    if m2:
        for part in m2.group(1).split(','):
            part=part.strip()
            if not part: continue
            part=re.sub(r'^type\s+', '', part)
            name=part.split(' as ')[-1].strip()
            if re.match(r'^[A-Za-z_$][\w$]*$', name): rec['names'].add(name)

for dp,dn,fn in os.walk(ROOT):
    if 'node_modules' in dp or '/.git' in dp: continue
    for f in fn:
        if not f.endswith(('.ts','.tsx')): continue
        path=os.path.join(dp,f)
        try: s=open(path,encoding='utf-8',errors='replace').read()
        except: continue
        specs=[]
        for m in imp_re.finditer(s):
            specs.append((m.group(2), m.group(1)))
        for m in exp_re.finditer(s):
            specs.append((m.group(1), m.group(0)))
        for m in req_re.finditer(s):
            specs.append((m.group(1), ''))
        for spec,clause in specs:
            t=resolve(path,spec)
            if t and not exists(t):
                add(t,clause)

# write stubs
STUB='''// AUTO-GENERATED STUB — this module is missing from the source dump.
// Replace with the real implementation when available.
function __makeStub(): any {
  const fn: any = function (..._args: any[]) { return fn }
  return new Proxy(fn, {
    get(_t, p) {
      if (p === Symbol.toPrimitive) return () => ''
      if (p === 'toString') return () => '[stub]'
      return fn
    },
    apply() { return fn },
    construct() { return {} },
  })
}
const __stub: any = __makeStub()
'''
count=0
for target,rec in missing.items():
    p=target
    if p.endswith(('.js','.jsx','.mjs','.cjs')):
        p=os.path.splitext(p)[0]+'.ts'
    elif not p.endswith(('.ts','.tsx')):
        p=p+'.ts'
    if not os.path.abspath(p).startswith(os.path.abspath(ROOT)+os.sep):
        continue
    os.makedirs(os.path.dirname(p), exist_ok=True)
    lines=[STUB]
    for name in sorted(rec['names']):
        lines.append(f'export const {name}: any = __stub')
    lines.append('export default __stub')
    open(p,'w',encoding='utf-8').write('\n'.join(lines)+'\n')
    count+=1
print('created',count,'stubs')
for t,rec in sorted(missing.items())[:20]:
    print(' ',os.path.relpath(t,ROOT), sorted(rec['names'])[:8], 'default' if rec['default'] else '')

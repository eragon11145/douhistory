#!/usr/bin/env python3
"""Rebuild data.js from an HTML export of the DOU All-Time Records sheet.

    python3 build_data.py path/to/unzipped_export
"""
import sys,re,json,datetime,os
from html.parser import HTMLParser
class P(HTMLParser):
    def __init__(s):
        super().__init__(); s.rows=[];s.row=None;s.cell=None;s.spans={};s.href=None;s.skip=0
    def handle_starttag(s,t,a):
        a=dict(a)
        if t=='style': s.skip+=1
        elif t=='tr': s.row={};s.col=0;s.r=len(s.rows)
        elif t in('td','th') and s.row is not None:
            s.cell={'t':'','tag':t,'cls':a.get('class',''),'cs':int(a.get('colspan',1)),'rs':int(a.get('rowspan',1)),'href':None}
        elif t=='a' and s.cell is not None: s.cell['href']=a.get('href')
        elif t=='br' and s.cell is not None: s.cell['t']+='\n'
    def handle_endtag(s,t):
        if t=='style': s.skip-=1
        elif t in('td','th') and s.cell is not None:
            while (s.r,s.col) in s.spans: s.col+=1
            if s.cell['tag']=='td':
                s.row[s.col]=s.cell
                for i in range(s.cell['rs']):
                    for j in range(s.cell['cs']):
                        if i or j: s.spans[(s.r+i,s.col+j)]=1
                s.col+=s.cell['cs']
            s.cell=None
        elif t=='tr' and s.row is not None: s.rows.append(s.row);s.row=None
    def handle_data(s,d):
        if s.cell is not None and not s.skip: s.cell['t']+=d
def load(f):
    p=P();p.feed(open(f,encoding='utf-8').read());return p.rows

src=sys.argv[1]
sheet=lambda n:load(os.path.join(src,n+'.html'))
g=lambda r,c:r.get(c,{}).get('t','').strip()
def num(s):
    s=re.sub(r'[^\d]','',s); return int(s) if s else 0

tables=sheet('Tables'); indiv=sheet('Indiv Records'); team=sheet('Team Tour Records'); alts=sheet('Alts')

events=[]; eidx={}
def category(n):
    n=re.sub(r'^\d{4} ','',n)
    n=re.sub(r' Playoffs$','',n)
    n=re.sub(r' [IVXL]+$','',n)
    return re.sub(r'^(Spring|Summer|Fall|Winter) ','',n)
for r in tables[1:]:
    name,year,date=g(r,0),g(r,1),g(r,2)
    if not name or not year.isdigit(): continue
    iso=''
    if date:
        d,m,y=date.split('/'); iso=f'{y}-{m}-{d}'
    url=r.get(6,{}).get('href') or g(r,6)
    eidx[name]=len(events)
    events.append({'n':name,'y':int(year),'d':iso,'k':'t' if g(r,3)=='Team Tours' else 'i',
                   't':g(r,4),'u':url if url.startswith('http') else '','c':category(name)})

players={}
def player(pid,name):
    p=players.setdefault(pid,{'n':name,'a':set()})
    return p
for r in alts[2:]:
    alias,name,pid=g(r,0),g(r,1),g(r,2)
    if pid.isdigit() and name:
        p=player(pid,name)
        for a in [alias]+[g(r,c) for c in range(6,47)]:
            if a and a.lower()!=name.lower(): p['a'].add(a)

# individual: [event, player, placement, wins, losses, champion]
I=[]
for r in indiv[3:]:
    t,pid=g(r,1),g(r,2)
    if t not in eidx or not pid.isdigit(): continue
    player(pid,g(r,6))
    I.append([eidx[t],pid,num(g(r,3)),num(g(r,7)),num(g(r,8)),1 if g(r,12)=='1' else 0])
# team: [event, player, team, price, tiers, wins, losses, team placement, champion]
T=[]
for r in team[3:]:
    t,pid=g(r,1),g(r,2)
    if t not in eidx or not pid.isdigit(): continue
    player(pid,g(r,7))
    T.append([eidx[t],pid,g(r,3),num(g(r,4)),g(r,5),num(g(r,9)),num(g(r,10)),num(g(r,8)),1 if g(r,14)=='1' else 0])

# Standings block of the Tables tab (columns AI onward)
S={}; last=None
for r in tables[1:]:
    tour,rank,name=g(r,34),g(r,35),g(r,36)
    if tour not in eidx or not name: last=None; continue
    mgr=[g(r,c) for c in (39,40,41) if g(r,c) in players]
    two_row = rank=='Rank' or (not rank and not g(r,45))
    if two_row:
        last={'team':name,'place':num(g(r,38)),'rank':0,'rec':'','mgr':mgr}
        S.setdefault(eidx[tour],[]).append(last)
    elif rank.isdigit() and g(r,37).count('-') and not g(r,38) and last:
        last['rank']=int(rank); last['rec']=g(r,37); last=None
    elif not rank and last: last=None
    else:
        S.setdefault(eidx[tour],[]).append({'team':name,'place':num(g(r,38)),'rank':num(rank),'rec':g(r,37),'mgr':mgr}); last=None

used={x[1] for x in I}|{x[1] for x in T}|{m for v in S.values() for s in v for m in s['mgr']}
out={'built':datetime.date.today().isoformat(),'events':events,
     'players':{k:[v['n'],sorted(v['a'],key=str.lower)] for k,v in players.items() if k in used},
     'indiv':I,'team':T,'standings':S}
path=os.path.join(os.path.dirname(os.path.abspath(__file__)),'data.js')
open(path,'w',encoding='utf-8').write('window.DOU='+json.dumps(out,ensure_ascii=False,separators=(',',':'))+';\n')
print(f"{len(events)} events, {len(out['players'])} players, {len(I)} individual rows, {len(T)} team rows, {len(S)} standings")

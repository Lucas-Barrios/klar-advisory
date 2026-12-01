import json,sys
D=json.load(open('glyphs.json'));G=D['g']
TRACK=-20; SEAM=1000; DROP=int(sys.argv[1]); STOPGAP=100; STOP=int(sys.argv[2])
def word(text, split):
    x=0; parts=[]; minx=G[text[0]]['bounds'][0]
    for ch in text:
        parts.append((x,G[ch]['d'])); x+=G[ch]['adv']+TRACK
    last=G[text[-1]]; right=x-(last['adv']+TRACK)+last['bounds'][2]
    paths=''.join(f'<path transform="translate({px:.0f} 1600) scale(1 -1)" d="{d}"/>' for px,d in parts)
    return minx,right,paths
def mark(text,split,uid,ink):
    minx,right,paths=word(text,split)
    drop=DROP if split else 0
    defs=f'<defs><clipPath id="{uid}-t"><rect x="-500" y="-500" width="99999" height="{SEAM+500}"/></clipPath><clipPath id="{uid}-b"><rect x="-500" y="{SEAM}" width="99999" height="9999"/></clipPath></defs>' if split else ''
    body=(f'<g clip-path="url(#{uid}-t)">{paths}</g><g transform="translate(0 {drop})" clip-path="url(#{uid}-b)">{paths}</g>') if split else paths
    sx=right+STOPGAP; base=1600+drop
    body+=f'<rect x="{sx:.0f}" y="{base-STOP}" width="{STOP}" height="{STOP}" rx="{STOP//10}" fill="#FFC20E"/>'
    return defs,f'<g fill="{ink}">{body}</g>',minx,sx+STOP,1600+drop
def wm(fn,ink,split):
    defs,g,x0,x1,h=mark('Klar',split,fn.split('.')[0],ink)
    open(fn,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{x0:.0f} 0 {x1-x0:.0f} {h}" role="img" aria-label="Klar"><title>Klar</title>{defs}{g}</svg>\n')
def icon(fn,split,size=512):
    defs,g,x0,x1,h=mark('K',split,fn.split('.')[0],'#F4F6F8')
    gw=x1-x0; sc=size*0.6/max(gw,h); tx=(size-gw*sc)/2-x0*sc; ty=(size-h*sc)/2
    open(fn,'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Klar"><title>Klar</title>{defs}<rect width="{size}" height="{size}" rx="{size*0.19:.0f}" fill="#1B2229"/><g transform="translate({tx:.1f} {ty:.1f}) scale({sc:.5f})">{g}</g></svg>\n')
wm('klar-wordmark.svg','#0D2440',True); wm('klar-wordmark-reversed.svg','#F4F6F8',True); wm('klar-wordmark-small.svg','#0D2440',False)
icon('klar-icon.svg',True); icon('favicon.svg',False)

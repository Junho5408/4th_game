"""Draws the battle illustration of Rio as separate SVG layers (Live2D-style rig).

Every layer uses the same 600x900 canvas so they line up when stacked.
The game moves the layers around pivots (see src/heroine.js).

Usage: python3 tools/art/make_heroine.py [out_dir]   (default public/assets/heroine)
"""
import os
import sys

W, H = 600, 900

DEFS = '''
<linearGradient id="hair" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#8f4c2c"/><stop offset="0.55" stop-color="#6e3820"/><stop offset="1" stop-color="#4a2314"/>
</linearGradient>
<linearGradient id="hairBack" x1="0" y1="0" x2="0" y2="1">
  <stop offset="0" stop-color="#5e2f1b"/><stop offset="1" stop-color="#3a1b10"/>
</linearGradient>
<radialGradient id="skin" cx="0.45" cy="0.4" r="0.7">
  <stop offset="0" stop-color="#fff0e4"/><stop offset="0.7" stop-color="#fbd9c2"/><stop offset="1" stop-color="#efbfa2"/>
</radialGradient>
<linearGradient id="cloak" x1="0" y1="0" x2="1" y2="0.3">
  <stop offset="0" stop-color="#4f9a7a"/><stop offset="0.45" stop-color="#2f6b5a"/><stop offset="1" stop-color="#1b3f37"/>
</linearGradient>
<linearGradient id="cloakDark" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#2f6b5a"/><stop offset="1" stop-color="#173831"/>
</linearGradient>
<linearGradient id="hat" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#7a5bc0"/><stop offset="0.5" stop-color="#4b3584"/><stop offset="1" stop-color="#2a1f45"/>
</linearGradient>
<linearGradient id="dress" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#fbf3dc"/><stop offset="1" stop-color="#d6c6a4"/>
</linearGradient>
<linearGradient id="brass" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#f6e0a4"/><stop offset="0.5" stop-color="#c9a96b"/><stop offset="1" stop-color="#7a5a2e"/>
</linearGradient>
<radialGradient id="iris" cx="0.5" cy="0.35" r="0.65">
  <stop offset="0" stop-color="#ffe7a0"/><stop offset="0.45" stop-color="#e0a23e"/><stop offset="0.85" stop-color="#8a4f1c"/><stop offset="1" stop-color="#4a2410"/>
</radialGradient>
<radialGradient id="flame" cx="0.5" cy="0.6" r="0.6">
  <stop offset="0" stop-color="#fffbe0"/><stop offset="0.4" stop-color="#ffe27a"/><stop offset="1" stop-color="#f0a842"/>
</radialGradient>
<radialGradient id="glass" cx="0.5" cy="0.55" r="0.65">
  <stop offset="0" stop-color="#fff6c8"/><stop offset="0.6" stop-color="#ffd56b" stop-opacity="0.95"/><stop offset="1" stop-color="#e08a35" stop-opacity="0.9"/>
</radialGradient>
<radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
  <stop offset="0" stop-color="#fff2b0" stop-opacity="0.9"/><stop offset="0.35" stop-color="#ffd56b" stop-opacity="0.45"/><stop offset="1" stop-color="#ffb84a" stop-opacity="0"/>
</radialGradient>
'''

INK = '#2a1610'
LINE = f'stroke="{INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"'
THIN = f'stroke="{INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"'


def svg(body):
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">'
            f'<defs>{DEFS}</defs>{body}</svg>')


HAIR_BACK = f'''
<path d="M208,190 C168,250 160,370 170,470 C176,530 166,575 150,625 C175,640 200,628 212,612 C222,640 250,645 268,622
 C285,640 315,640 332,622 C350,645 378,640 388,612 C400,628 425,640 450,625 C434,575 424,530 430,470
 C440,370 432,250 392,190 Z" fill="url(#hairBack)" {LINE}/>
<path d="M200,300 C192,380 196,470 190,560 M400,300 C408,380 404,470 410,560 M240,420 C238,480 236,540 238,600
 M360,420 C362,480 364,540 362,600" fill="none" stroke="#2c140b" stroke-width="2.5" opacity="0.6"/>
'''

BODY = f'''
<!-- boots -->
<path d="M252,790 L290,790 L292,858 C292,868 250,870 244,862 C240,850 248,835 252,820 Z" fill="#4a2e1e" {LINE}/>
<path d="M310,790 L348,790 L352,820 C356,835 360,850 356,862 C350,870 308,868 308,858 Z" fill="#3d2619" {LINE}/>
<path d="M256,800 L262,850" stroke="#7a5232" stroke-width="4" stroke-linecap="round"/>
<!-- skirt -->
<path d="M252,430 L348,430 L372,800 C330,815 270,815 228,800 Z" fill="url(#dress)" {LINE}/>
<path d="M285,560 C282,650 280,720 276,800 M318,560 C322,650 326,720 330,800" fill="none" stroke="#bfae8c" stroke-width="3"/>
<!-- belt -->
<path d="M250,515 L350,515 L352,537 L248,537 Z" fill="#5a3a24" {THIN}/>
<rect x="288" y="512" width="24" height="28" rx="4" fill="url(#brass)" {THIN}/>
<!-- cloak panels -->
<path d="M232,362 C206,368 190,384 186,412 L158,800 C196,818 238,816 264,802 L262,430 C258,400 248,378 232,362 Z"
 fill="url(#cloak)" {LINE}/>
<path d="M368,362 C394,368 410,384 414,412 L442,800 C404,818 362,816 336,802 L338,430 C342,400 352,378 368,362 Z"
 fill="url(#cloakDark)" {LINE}/>
<path d="M200,500 C196,600 190,700 182,790 M232,560 C232,640 230,720 228,800 M400,500 C404,600 410,700 418,790"
 fill="none" stroke="#173831" stroke-width="3" opacity="0.55"/>
<path d="M210,450 C206,520 204,600 198,680" fill="none" stroke="#7ec4a2" stroke-width="3" opacity="0.5"/>
<!-- cloak hem trim -->
<path d="M160,790 C198,808 238,806 264,792" fill="none" stroke="#c9a96b" stroke-width="5"/>
<path d="M336,792 C362,806 402,808 440,790" fill="none" stroke="#9a7740" stroke-width="5"/>
<!-- left arm (hanging) -->
<path d="M222,380 C196,420 180,500 172,585 C185,598 205,600 218,592 C222,520 230,455 246,412 Z" fill="url(#cloak)" {LINE}/>
<path d="M190,480 C186,520 184,555 182,580" fill="none" stroke="#7ec4a2" stroke-width="3" opacity="0.5"/>
<ellipse cx="196" cy="606" rx="15" ry="17" fill="url(#skin)" {THIN}/>
<!-- neck -->
<path d="M284,310 L316,310 L318,368 L282,368 Z" fill="#f3c9ad"/>
<path d="M284,330 C295,342 305,342 316,330 L316,318 L284,318 Z" fill="#e0a98c"/>
<!-- capelet -->
<path d="M214,372 C248,348 352,348 386,372 C402,398 398,432 382,450 C340,462 260,462 218,450 C202,432 198,398 214,372 Z"
 fill="#2f6b5a" {LINE}/>
<path d="M218,446 C260,458 340,458 382,446" fill="none" stroke="#c9a96b" stroke-width="4"/>
<path d="M232,380 C240,400 244,420 246,446 M368,380 C360,400 356,420 354,446" fill="none" stroke="#1b3f37" stroke-width="3"/>
<!-- collar and brooch -->
<path d="M270,352 L300,378 L330,352 L326,372 L300,392 L274,372 Z" fill="#fbf3dc" {THIN}/>
<circle cx="300" cy="400" r="15" fill="url(#brass)" {THIN}/>
<circle cx="300" cy="400" r="8" fill="#6fd49a" stroke="#2f6b5a" stroke-width="2"/>
<circle cx="297" cy="397" r="2.5" fill="#ffffff"/>
'''

ARM_RIGHT = f'''
<path d="M378,380 C410,410 438,462 444,512 C447,548 436,574 424,590 C412,594 400,590 396,580 C408,550 412,522 404,494
 C396,462 378,436 360,414 Z" fill="url(#cloakDark)" {LINE}/>
<path d="M420,470 C430,500 434,530 430,560" fill="none" stroke="#4f9a7a" stroke-width="3" opacity="0.6"/>
<ellipse cx="414" cy="594" rx="15" ry="14" fill="url(#skin)" {THIN}/>
'''

LANTERN = f'''
<path d="M414,596 L414,616" stroke="#5a3a24" stroke-width="4"/>
<path d="M402,606 C402,592 426,592 426,606" fill="none" stroke="#7a5a2e" stroke-width="3"/>
<path d="M398,616 L430,616 L438,632 L390,632 Z" fill="url(#brass)" {THIN}/>
<rect x="392" y="632" width="44" height="62" rx="6" fill="url(#glass)" {THIN}/>
<path d="M414,646 C424,660 424,676 414,684 C404,676 404,660 414,646 Z" fill="url(#flame)"/>
<path d="M392,650 L436,650 M392,676 L436,676 M406,632 L406,694 M422,632 L422,694" stroke="#7a5a2e" stroke-width="2.5" opacity="0.8"/>
<path d="M388,694 L440,694 L432,708 L396,708 Z" fill="url(#brass)" {THIN}/>
<path d="M398,636 L398,666" stroke="#ffffff" stroke-width="3" opacity="0.6" stroke-linecap="round"/>
<!-- moss tuft on the lantern -->
<path d="M396,616 C392,606 402,604 404,612 C406,604 416,606 412,616 Z" fill="#74a94d" {THIN}/>
'''

GLOW = '<circle cx="414" cy="664" r="120" fill="url(#glow)"/>'

HEAD = f'''
<!-- ears -->
<ellipse cx="226" cy="262" rx="10" ry="16" fill="#f6cfb5" {THIN}/>
<ellipse cx="374" cy="262" rx="10" ry="16" fill="#f6cfb5" {THIN}/>
<!-- face -->
<path d="M226,230 C224,292 256,332 300,340 C344,332 376,292 374,230 C372,178 340,158 300,158 C260,158 228,178 226,230 Z"
 fill="url(#skin)" {LINE}/>
<!-- shadow under the bangs -->
<path d="M232,236 C260,246 280,236 300,246 C320,236 342,248 368,236 L368,222 L232,222 Z" fill="#e8b496" opacity="0.7"/>
<!-- brows -->
<path d="M250,226 C258,222 268,221 276,223 M324,223 C332,221 342,222 350,226" fill="none" stroke="#6b3a24" stroke-width="2.5" stroke-linecap="round" opacity="0.8"/>
<!-- blush -->
<ellipse cx="252" cy="298" rx="17" ry="8" fill="#f29a8c" opacity="0.45"/>
<ellipse cx="348" cy="298" rx="17" ry="8" fill="#f29a8c" opacity="0.45"/>
<path d="M244,296 L250,292 M254,298 L260,294 M340,298 L346,294 M350,296 L356,292" stroke="#e07a6a" stroke-width="1.8" opacity="0.6"/>
<!-- nose -->
<path d="M302,280 C303,286 301,290 298,291" fill="none" stroke="#d4917a" stroke-width="2.5" stroke-linecap="round"/>
'''

MOUTH = '''
<path d="M288,309 C294,316 306,316 312,309 C306,312 294,312 288,309 Z" fill="#b85a52" stroke="#7a2e28" stroke-width="2" stroke-linejoin="round"/>
<path d="M293,312 C298,315 302,315 307,312" fill="none" stroke="#f29a8c" stroke-width="1.5"/>
'''


def eye(cx, flip):
    s = -1 if flip else 1
    o = s  # outer side: left eye -> left, right eye -> right
    return f'''
<path d="M{cx-22},{262} C{cx-20},{238} {cx+20},{238} {cx+22},{262} C{cx+20},{290} {cx-20},{290} {cx-22},{262} Z" fill="#ffffff"/>
<ellipse cx="{cx+2*s}" cy="266" rx="16" ry="22" fill="url(#iris)"/>
<ellipse cx="{cx+2*s}" cy="268" rx="7" ry="10" fill="#3a1a0c"/>
<ellipse cx="{cx-5+2*s}" cy="256" rx="6" ry="7" fill="#ffffff"/>
<circle cx="{cx+8+2*s}" cy="276" r="3" fill="#ffffff" opacity="0.85"/>
<path d="M{cx-26*o},258 C{cx-16*o},236 {cx+14*o},236 {cx+24*o},254" fill="none" stroke="#2a1610" stroke-width="6" stroke-linecap="round"/>
<path d="M{cx+24*o},254 C{cx+26*o},258 {cx+26*o},262 {cx+24*o},266" fill="none" stroke="#2a1610" stroke-width="2" stroke-linecap="round"/>
<path d="M{cx-24*o},254 L{cx-33*o},247" stroke="#2a1610" stroke-width="3.5" stroke-linecap="round"/>
<path d="M{cx-14},{288} C{cx-4},{292} {cx+6},{292} {cx+14},{287}" fill="none" stroke="#6b3a28" stroke-width="2" stroke-linecap="round"/>
'''


EYES_OPEN = eye(264, False) + eye(336, True)

EYES_CLOSED = '''
<path d="M240,268 C250,280 278,280 288,268" fill="none" stroke="#2a1610" stroke-width="5" stroke-linecap="round"/>
<path d="M312,268 C322,280 350,280 360,268" fill="none" stroke="#2a1610" stroke-width="5" stroke-linecap="round"/>
<path d="M238,268 L232,264 M362,268 L368,264" stroke="#2a1610" stroke-width="3" stroke-linecap="round"/>
'''

HAIR_FRONT = f'''
<!-- side locks -->
<path d="M232,196 C210,240 204,300 210,360 C214,400 208,430 198,456 C222,448 236,420 238,388 C242,340 238,280 250,226 Z"
 fill="url(#hair)" {LINE}/>
<path d="M368,196 C390,240 396,300 390,360 C386,400 392,430 402,456 C378,448 364,420 362,388 C358,340 362,280 350,226 Z"
 fill="url(#hair)" {LINE}/>
<!-- bangs -->
<path d="M222,236 C222,186 256,152 300,152 C344,152 378,186 378,236 C370,226 362,214 356,206 C356,222 352,230 346,238
 C340,230 332,216 322,206 C322,222 316,232 308,240 C306,232 300,218 292,206 C288,222 278,232 264,238
 C266,232 262,218 256,208 C250,222 240,232 228,240 Z" fill="url(#hair)" {LINE}/>
<!-- shine -->
<path d="M246,190 C266,176 290,172 312,174" fill="none" stroke="#c07a45" stroke-width="6" stroke-linecap="round" opacity="0.8"/>
<path d="M330,178 C340,182 348,188 354,196" fill="none" stroke="#c07a45" stroke-width="4" stroke-linecap="round" opacity="0.6"/>
<path d="M214,300 C212,330 214,360 212,390" fill="none" stroke="#a5603a" stroke-width="3" opacity="0.6"/>
'''

HAT = f'''<g transform="translate(0,-24)">
<!-- cone, tip bent to the right -->
<path d="M236,178 C246,120 262,70 300,40 C328,18 360,8 392,18 C370,24 350,40 340,64 C330,96 336,140 362,178 Z"
 fill="url(#hat)" {LINE}/>
<path d="M300,60 C292,100 286,140 282,176" fill="none" stroke="#9a7ad8" stroke-width="4" opacity="0.5" stroke-linecap="round"/>
<!-- band -->
<path d="M240,160 C278,172 322,172 358,160 L362,180 C324,192 276,192 236,180 Z" fill="#4f8a43" {THIN}/>
<path d="M244,166 C280,176 320,176 356,166" fill="none" stroke="#8fc45a" stroke-width="2.5"/>
<!-- brim -->
<path d="M110,200 C140,170 220,160 300,162 C380,160 460,170 490,196 C470,222 390,232 300,230 C210,232 128,226 110,200 Z"
 fill="url(#hat)" {LINE}/>
<path d="M140,206 C200,222 400,224 462,202" fill="none" stroke="#21183a" stroke-width="4" opacity="0.6"/>
<path d="M150,190 C200,176 260,172 300,172" fill="none" stroke="#9a7ad8" stroke-width="3" opacity="0.6"/>
<!-- leaf charm and a little star -->
<path d="M344,172 C352,154 372,152 378,160 C372,174 356,180 344,172 Z" fill="#74a94d" {THIN}/>
<path d="M350,170 L372,160" stroke="#3f6b2e" stroke-width="2"/>
<path d="M392,20 l4,10 l10,2 l-8,6 l3,10 l-9,-6 l-9,6 l3,-10 l-8,-6 l10,-2 Z" fill="#ffd56b" stroke="#a07a2e" stroke-width="1.5"/>
</g>'''

LAYERS = {
    'hair_back': HAIR_BACK, 'body': BODY, 'arm_right': ARM_RIGHT, 'lantern': LANTERN, 'glow': GLOW,
    'head': HEAD, 'mouth': MOUTH, 'eyes_open': EYES_OPEN, 'eyes_closed': EYES_CLOSED,
    'hair_front': HAIR_FRONT, 'hat': HAT,
}

# Back-to-front order for a flat preview (the game uses the same order).
ORDER = ['glow', 'hair_back', 'body', 'arm_right', 'lantern', 'head', 'mouth', 'eyes_open', 'hair_front', 'hat']


def main():
    out = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith('--') else os.path.join('public', 'assets', 'heroine')
    os.makedirs(out, exist_ok=True)
    for k, body in LAYERS.items():
        with open(os.path.join(out, f'{k}.svg'), 'w') as f:
            f.write(svg(body))
    if '--preview' in sys.argv:
        with open(sys.argv[sys.argv.index('--preview') + 1], 'w') as f:
            f.write(svg(''.join(LAYERS[k] for k in ORDER)))
    print('wrote', len(LAYERS), 'layers to', out)


if __name__ == '__main__':
    main()

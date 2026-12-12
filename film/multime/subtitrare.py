"""Poziționează subtitrarea copiei pentru proiecție departe de grafica filmului."""
def layout(folder,cues):
    def time(t):
        s,cs=divmod(round(t*100),100)
        return f'0:{s//60:02}:{s%60:02}.{cs:02}'
    header="""[Script Info]
ScriptType: v4.00+
PlayResX: 1280
PlayResY: 720
WrapStyle: 2
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: RO,Liberation Sans,39,&H00F3FAFF,&H00F3FAFF,&H40130904,&H40130904,1,0,0,0,100,100,0,0,3,7,0,2,45,45,35,1
[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
"""
    lines=[]
    for a,b,txt in cues:
        # În prim-planurile cu ecrane păstrăm vizibile mesajele din partea de jos.
        upper=a<6.85 or 9.25<=a<11.6 or 25<=a<27.5 or 40.9<=a<44.5 or 48.45<=a<51.51
        pos=r'{\an8\pos(640,81)}' if upper else r'{\an2\pos(640,679)}'
        # Întrebarea și replica de final există integral în grafica filmului.
        if 7<=a<9 or a>56:continue
        if 14.5<=a<19:pos=r'{\an8\pos(958,124)}'
        if 51.51<=a<56:pos=r'{\an9\pos(1212,91)}'
        if 44.5<=a<48.45:
            # Nu acoperim zona și ora pe laptop sau mesajul din planul următor.
            txt=txt.replace('\n',' ')
            pos=r'{\an2\pos(640,699)\fs33}'
        txt=txt.replace('\n',r'\N')
        lines.append(f'Dialogue: 0,{time(a)},{time(b)},RO,,0,0,0,,{pos}{txt}\n')
    (folder/'scena.ass').write_text(header+''.join(lines),encoding='utf-8')

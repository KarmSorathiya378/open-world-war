"""Evergreen layered boughs, broadleaf clumps and shoreline details."""
def fir(label,lean,fat,rows):
    begin(label)
    def trunk(h):return V((lean*h*h,h,.026*sin(4*h)))
    tube([trunk(h) for h in (-.044,.047,.39,.66,.986)],[.043,.029,.021,.015,.004],'573b33',stone,8)
    for j in range(6):
        a=j*tau/6
        tube([trunk(.11),V((cos(a)*.058,.008,sin(a)*.058)),V((cos(a)*.099,-.039,sin(a)*.099))],[.021,.02,.01],'624031',stone,5)
    for row in range(rows):
        t=row/rows
        h=.217+.793*t
        n=round(9-t*4)
        for j in range(n):
            a=tau*j/n+row*2.4+rand(-.124,.124)
            f=V((cos(a),0,sin(a)));r=f.cross(up)
            length=rand(.77,1.25)*fat*(.21-.16*t)
            o=trunk(h+rand(-.018,.018))
            tip=o+length*f-up*(.091-.06*t)
            # Layer five irregular, drooping fingers around the ridge of each bough.
            top=o+f*(length*.254)+up*rand(.054,.114)
            spine=o+f*length*.766+up*rand(-.027,.001)
            tint=rgb(pick(['22554a','286454','305948','356353']),.54+.91*t)
            root=vertex(o,rgb(tint,.35));ridge=vertex(top,rgb(tint,1.34));bend=vertex(spine,rgb(tint,1.11))
            last=None
            for k in range(11):
                v=(k-5)/5
                dx=1-abs(v)*.8-(k%2==0)*.147
                p=tip+length*(f*(dx-1)+r*(v*.546))+up*(.027*abs(v)+(.032 if k%2==0 else 0)+rand(-.014,.015))
                nxt=vertex(p,rgb(tint,rand(.71,1.41)*(.47 if k%2==0 else 1)))
                if last is not None:
                    center=ridge if k<=3 or k>7 else bend
                    face([center,nxt,last],leaf,round=True)
                    face([root,last,nxt],leaf)
                    if k==4:face([ridge,bend,last],leaf)
                    if k==8:face([ridge,last,bend],leaf)
                if k in (0,10):face([root,ridge,nxt],leaf)
                last=nxt
    # Broken leading branch and tufted new shoots.
    for k in range(8):
        a=k*2.39
        r=.081*(1-k*.092)
        o=trunk(.901+k*.014)
        f=V((cos(a),0,sin(a)))
        tube([o,o+r*f*.49+up*.028,o+r*f+up*.061],[.021,.031,.002],'468062',leaf,4)
    tube([trunk(.91),trunk(1.021),trunk(1.054)],[.029,.015,.001],'448267',leaf,5)
    finish()

fir('Hemlock',.038,1.14,8)
fir('SilverFir',-.047,.92,9)
fir('BentPine',.096,1.04,6)
for label,tint in [('Aspen','c3bc41'),('Alder','749636'),('Maple','df782f')]:
    begin(label)
    trunk='c4a677' if label=='Aspen' else '66412f'
    tube([(0,-.077,0),(-.02,.251,.003),(.042,.485,.008),(.005,.86,0)],[.071,.046,.039,.014],trunk,stone)
    for i in range(12):
        a=i*2.4
        f=V((cos(a),0,sin(a)))
        t=i/12
        p=f*rand(.19,.318)*(1-t*t)+up*(.528+.417*t)
        tube([(-.015,.224+.337*t,0),p*.7+up*.012,p],[.028,.016,.005],trunk,stone,6)
        w=rand(.128,.226)
        c=rgb(tint,.49+.69*t)
        blob(p,(w,w*.84,w*.87),c,leaf,8,4,.315)
        for k in range(13):
            a=k*2.401
            d=V((cos(a),rand(-.45,.89),sin(a))).normalized()
            tip=p+d*w*.93
            u=d.cross(up)*w*.306
            v=(up*.64+d*.33)*w*.33
            co=rgb(c,rand(.91,1.33))
            tuft=[vertex(tip+x,rgb(co,h)) for x,h in [(-u,.79),(v,1.54),(u,.89),(-v,.46),(d*.034,1.14)]]
            for j in range(4):face([tuft[j],tuft[(j+1)%4],tuft[4]],leaf)
    finish()
for i in range(3):
    begin('Schist'+str(i))
    blob((0,.16,0),(1,.67 if i else .92,.85),pick(['767884','847d78','737477']),stone,8,4,.33,False)
    finish()
begin('Huckleberry')
for i in range(13):
    a=i*tau/13;v=rand(.4,1)
    p=(.537*cos(a),.124+v*.214,.457*sin(a))
    blob(p,(.41,.32,.436),pick(['618034','557137','7b963e']),leaf,6,3,.304)
    if i%3==0:blob((p[0],p[1]+.29,p[2]),(.083,.081,.086),'d24424',leaf,5,2)
finish()
for label in ('Grass','Fern','Reeds','Lupine','Daisy'):
    begin(label)
    for j in range(9 if label!='Fern' else 6):
        a=j*2.39
        f=V((cos(a),0,sin(a)));r=f.cross(up)
        o=rand(.018,.18)*f
        h=rand(.18,.483)*(2 if label=='Reeds' else 1)
        bend=rand(.08,.33)
        tip=o+up*h+f*bend
        c=pick(['638236','889b45','7e9f3a','a9ae49'])
        w=.013 if label=='Reeds' else .031
        pts=[vertex(o+r*s*w,rgb(c,.31)) for s in sides]+[vertex(o+r*s*w*.84+up*h*.65+f*bend*.35,rgb(c,.896)) for s in sides]+[vertex(tip,rgb(c,1.624))]
        face([pts[0],pts[1],pts[3],pts[2]],leaf)
        face([pts[2],pts[3],pts[4]],leaf)
        if label=='Fern':
            for k in range(1,7):
                t=k/8
                base=o+f*(t*bend*1.43)+up*(h*sin(t*2.046))
                for s in sides:
                    tip=base+r*s*.159*(1-t)+f*.098
                    face([vertex(base,rgb(c,.8)),vertex(base+f*.084+up*.031,rgb(c,1.4)),vertex(tip,rgb(c,1.6))],leaf)
    if label in ('Daisy','Lupine'):
        for i in range(3):
            tip=V((rand(-.17,.17),rand(.41,.63),rand(-.17,.17)))
            rod((0,0,0),tip,.008,'638028',leaf,4)
            if label=='Daisy':
                col=pick(['fff0c1','ffde78','fffaf0'])
                for j in range(7):
                    f=V((sin(j*tau/7),0,cos(j*tau/7)))
                    r=f.cross(up)
                    face([vertex(tip,'ec8c21'),vertex(tip+f*.066+r*.024+up*.024,col),vertex(tip+f*.061-r*.017+up*.027,col)],leaf)
            else:turned(*tip,[(0,.033,.67),(.048,.058,1),(.133,.034,1.57),(.212,.005,1.8)],pick(['8274de','c4609a','6657bc']),leaf,6)
    finish()


# Distant tree crowns have the same drooping silhouette at a fraction of the cost.
begin('FarFir')
tube([(0,-.03,0),(0,.74,0)],[.035,.016],'634935',stone,5)
for j in range(6):
    y=.16+.128*j
    r=.234-j*.031
    top=vertex((.01,y+.275,-.01),'528064')
    ring=[]
    for k in range(16):
        a=k*tau/16+j*1.7
        w=r*rand(.71,1.24)
        ring.append(vertex((w*cos(a),y+k%2*.078,w*sin(a)),pick(['174737','326650','234638'])))
    for k in range(16):face([ring[k-1],top,ring[k]],leaf,round=True)
finish()

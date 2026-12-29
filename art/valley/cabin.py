"""The wheelhouse, ribbed arching beams and brass chart desk."""
begin('Wheelhouse')
a,b=2.57,2.72
# Weathered quarter-sawn boards and the raised grip strip.
box((0,-.086,0),(5.18,.103,5.54),dark)
for j in range(-10,11):
    x=j*.247
    box((x,-.032,0),(.243,.064,5.44),pick(cedars))
    if abs(j)<=4:
        box((j*.23,.041,0),(.226,.081,3.99),pick(['865239','80422c','764730']))
        for s in sides:
            for t in sides:rod((j*.23+.072*t,.079,s*1.847),(j*.23+.072*t,.085,s*1.847),.012,brass)
    for lo,hi in [(-2.73,.975),(2.36,2.73)] if abs(j)<3 else [(-2.73,2.73)]:
        box((x,3.049,(lo+hi)/2),(.24,.103,hi-lo),pick(cedars))
# Centre rug, double selvedge and woven diamonds
box((0,.084,.15),(1.447,.008,3.12),'224448',stone)
for s in sides:
    for i,c in enumerate([brass,cream,'903f2e']):
        box((s*(.693-.02*i),.09,.15),(.013,.006,3.08),c,stone)
    for i in range(26):
        z=-1.32+.117*i
        for t in sides:beam((s*.611,.092,z+t*.054),(s*.548,.092,z),.017,.005,'ca9147',stone,.12,X)
    for z in (-1.399,1.701):box((0,.092,z),(1.428,.005,.027),brass,stone)
    box((s*1.008,.083,0),(.046,.017,3.99),brass,metal)
    for x in (-.681,.681):
        box((x,3.54,1.659),(.134,1.24,1.432),dark)
        box((x,2.96,1.659),(.123,.087,1.432),brass,metal)
    box((0,3.54,1.666+s*.743),(1.41,1.24,.127),dark)
    # Wall panels, mullions and roof ribs around the wheel.
    for j in range(6):
        y=.085+.151*j
        box((0,y,s*b),(5.29,.147,.125),pick(cedars))
        box((s*a,y,0),(.126,.147,5.49),pick(cedars))
    for h,w,d,c in [(.159,.129,.208,dark),(.891,.114,.212,dark),(.964,.049,.243,brass),(2.456,.163,.196,dark),(2.61,.293,.162,jade),(2.848,.176,.226,oak),(2.973,.202,.26,dark)]:
        box((0,h,s*b),(5.33,w,d),c)
        box((s*a,h,0),(d,w,5.53),c)
    for z in (-b,-1.55,.76,b):
        width=.247 if abs(z)==b else .157
        x=s*a
        box((x,1.54,z),(width,3.1,width),dark)
        for h in (.9,1.07,2.39,2.63):box((x,h,z),(width+.035,.067,width+.035),bronze,metal)
    for x in (-1.89,-1.04,1.04,1.89):
        box((x,1.691,s*b),(.1,1.57,.155),dark)
        box((x,1.691,s*(b-.083)),(.029,1.57,.03),brass,metal)
    for z in (-b+.105,-1.52,.741,2.592):
        x=s*2.48
        if s==1:
            box((0,2.902,z),(5.16,.211,.235),dark)
            box((0,2.792,z),(5.16,.023,.162),brass,metal)
        pts=[(x,1.895,z),(x-.112*s,2.236,z),(x-.325*s,2.504,z),(x-.618*s,2.659,z),(x-.962*s,2.845,z)]
        for j in range(4):
            beam(pts[j],pts[j+1],.21,.133,oak,wood,.09,Z)
        tube([(u,v,w+.109) for u,v,w in pts],.021,gold,metal)
    # Open pass-through for the shoulder camera. Frame with an outboard arch.
    box((s*2.352,1.128,.746),(.347,2.249,.129),jade)
    box((s*2.127,1.351,.746),(.16,2.704,.19),oak)
    box((s*2.031,1.384,.853),(.034,2.57,.065),brass,metal)
    for y in (.18,.97,2.089,2.356):
        box((s*2.349,y,.687),(.51,.123,.216),oak)
        box((s*2.127,y,.746),(.198,.089,.23),brass,metal)
    beam((s*2.127,2.107,.746),(s*1.335,2.786,.746),.18,.133,oak)
    # A line of little brass fasteners catches the light above the footlocker.
    for j in range(6):
        rod((s*2.125,.572+j*.223,.844),(s*2.125,.572+j*.223,.866),.024,brass,metal,6)
    # Leather-trimmed instrument plinths and side throttles.
    x=s*2.22
    box((x,.54,-.825),(.665,1.069,1.437),dark)
    for j in range(4):
        y=.159+j*.224
        box((s*1.875,y,-.825),(.073,.209,1.291),jade)
        box((s*1.82,y,-.825),(.053,.054,.219),gold,metal)
    box((x,1.064,-.825),(.777,.102,1.519),oak)
    for i in range(3):
        z=-.68-.179*i
        rod((x,1.102,z),(x-.131*s,1.334,z),.033,brass)
        blob((x-.131*s,1.347,z),(.082,.073,.07),scarlet if i==0 else ink,slate)
    for z in (-2.095,1.833):
        rod((s*1.721,2.596,z),(s*1.721,2.956,z),.022,bronze)
        lamp(s*1.721,2.046,z,1.033)
    # Olive sacks, barrel staves and shelves at the aft stations.
    x=s*2.041
    turned(x,0,1.59,[(0,.411,.57),(.13,.438,.9),(.59,.489,1),(.965,.422,1),(1.069,.412,.87)],oak,wood,14)
    for h,r in [(.126,.444),(.336,.476),(.845,.47),(1,.433)]:hoop((x,h,1.59),r,.036,iron,up,16)
    for j in range(6):
        blob((x+rand(-.237,.237),1.093+rand(.012,.086),1.59+rand(-.19,.19)),(.11,.138,.12),pick(['921e14','ac4032','cf882e']),slate)
    for h in (.445,1.083,1.721):
        box((s*1.927,h,2.433),(1.307,.088,.646),oak)
        for j in range(5):
            turned(s*(1.507+j*.211),h+.052,2.41,[(0,.097,.6),(.2,.093,1),(.281,.041,1.2),(.35,.04,1)],pick([jade,bronze,'712922']),slate,8)
# Curved sun shades, hanging cord and scalloped trim.
for s in sides:
    for i in range(10):
        x=s*(1.163+.139*i)
        y=2.371-.169*sin(pi*i/9)
        box((x,(2.623+y)/2,-2.555),(.139,2.623-y,.108),pick([jade,'196364','165455']),stone)
        rod((x-.071,y,-2.496),(x+.071,y,-2.496),.018,gold)
    for x in (1.115,1.958):tube([(s*x,2.677,-2.426),(s*x,2.313,-2.419),(s*(x+.035),2.207,-2.419)],.019,'d7b070',stone)
# Desk surfaces in worn lacquer, practical chart, stacked books and tea.
wz=-1.55*1.18
box((0,.529,wz-.353),(2.734,.981,.756),dark)
box((0,.988,wz-.297),(2.754,.086,.787),brass,metal)
box((0,1.049,wz-.277),(2.822,.094,.811),oak)
for s in sides:
    for x in (.69,1.035):
        for z,d,r,c in [(-.245,.213,.177,ink),(-.04,.065,.16,brass),(.025,.026,.143,iron)]:
            rod((x*s,1.226,wz+z),(x*s,1.226,wz+z+d),r,c,metal,24)
        hoop((s*x,1.226,wz+.064),.139,.014,gold)
    for i in range(4):
        x=s*(.333+i*.276)
        box((x,.536,wz+.031),(.269,.876,.082),jade)
        for y in (.25,.88):rod((x,y,wz+.074),(x,y,wz+.107),.027,gold,metal,7)
    for y in (.194,.793):box((s*.737,y,wz+.097),(1.168,.057,.056),brass,metal)
    for i in range(4):
        x=s*(1.224-i*.078)
        turned(x,1.102,-1.866,[(0,.024,.8),(.041,.033,1),(.113,.029,1.2)],bronze)
    # Coiled copper lines run toward the front windows.
    for i in range(3):
        tube([(s*1.324,.36+i*.154,-1.87),(s*1.485,.36+i*.154,-1.87),(s*1.61,.251+i*.11,-1.874),(s*1.802,.249+i*.11,-2.477)],.043,bronze)
    for h in (.29,.38,.47,.56,.65):
        box((s*.84,h,wz+.103),(.509,.033,.087),dark)
badge(0,.605,wz+.091,.274)
rod((0,1.13,wz-.229),(0,1.13,wz+.194),.137,bronze)
for k in range(3):
    box((-1.223+rand(-.023,.027),1.131+.067*k,-2.263),(.321,.067,.469),pick([scarlet,ink,jade]),stone)
    box((-1.219,1.132+.067*k,-2.025),(.306,.043,.014),cream,stone)
turned(1.264,1.099,-1.956,[(0,.063,.81),(.019,.079,1),(.143,.087,1.1),(.147,.076,1.1),(.134,.075,.58)],cream,slate)
hoop((1.338,1.18,-1.956),.05,.012,bronze)
for i in range(3):
    box((.04*i,1.102+.004*i,-2.207),(.685,.003,.364),cream,stone)
    rod((-.36,1.134,-2.066-i*.15),(.387,1.134,-2.066-i*.15),.032,'edc995',stone)
finish()


begin('Helm')
# Wrapped rim, turned spokes, brass ferrules and a carved centre.
hoop((0,0,0),.409,.041,'6d3622',Z,56)
for r in (.374,.443):hoop((0,0,.018),r,.0067,brass,Z,48)
for j in range(8):
    a=j*pi/4
    d=V((sin(a),cos(a),0))
    def at(h):return d*h
    tube([at(h) for h in (.088,.139,.164,.188,.271,.341,.358,.393)],[.034,.039,.027,.028,.044,.025,.036,.04],oak,wood,12)
    for h,r in [(.123,.044),(.172,.034),(.353,.038),(.392,.046),(.472,.035),(.552,.043)]:
        rod(at(h),at(h+.016),r,gold,metal,12)
    tube([at(h) for h in (.412,.461,.488,.531,.563,.591)],[.046,.042,.028,.04,.049,.021],dark,wood,12)
    blob(at(.409)+Z*.047,(.025,.025,.011),gold,metal,8,3)
    for k in range(5):
        b=a+.23+.064*k
        normal=V((cos(b),-sin(b),0))
        hoop(V((sin(b),cos(b),0))*.409,.042,.0042,'c38950',normal,12)
for h,r,c in [(-.066,.135,ink),(.026,.139,brass),(.065,.117,iron),(.096,.084,oak)]:
    rod((0,0,h),(0,0,h+.046),r,c,metal,30)
for i in range(12):
    x=.113*sin(i*tau/12)
    y=.113*cos(i*tau/12)
    rod((x,y,.081),(x,y,.119),.008,cream,metal,7)
finish()
begin('Gauntlets')
for s in sides:
    x=s*.412
    # Inset thumb, four curled fingers and a separate reinforced palm.
    blob((x,.006,.065),(.084,.102,.065),'462820',stone,12,7)
    for i in range(4):
        xx=x+.003*i*s
        h=.073-.037*i
        tube([(xx+s*.015,h,.079),(xx+s*.059,h,.044),(xx+s*.065,h,-.003),(xx+s*.029,h,-.049),(xx-s*.02,h,-.05),(xx-s*.045,h,-.017)],[.019,.022,.021,.019,.017,.012],'854934',stone,9)
        blob((xx+s*.062,h,.038),(.012,.013,.022),brass,metal,7,4)
    tube([(x-s*.03,.016,.087),(x-s*.061,.051,.057),(x-s*.073,.081,.021),(x-s*.04,.11,-.004)],[.04,.035,.031,.027],'884a35',stone,12)
    blob((x-s*.041,.109,-.003),(.03,.028,.029),'8b5133',stone)
    # Raised thumb seam and triple stitched bracers.
    sleeve=lambda k:V((x+s*k*.153,-.042-.546*k,.067+k))
    tube([sleeve(k) for k in (.021,.086,.142,.18,.23,.268,.334,.392,.53)],[.065,.084,.088,.093,.116,.106,.134,.142,.171],'235563',stone,12)
    tube([sleeve(k) for k in (.067,.111,.159,.214)],[.081,.085,.118,.122],'563021',stone,12)
    for k,r in [(.077,.083),(.167,.121),(.208,.123),(.307,.133)]:
        rod(sleeve(k),sleeve(k+.012),r,bronze if k<.23 else brass,metal,16)
    for i in range(3):
        a=sleeve(.131)+V((.04*s*(i-1),.079,.062))
        blob(a,(.012,.011,.009),gold,metal,7,3)
finish()

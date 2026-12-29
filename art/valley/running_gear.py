"""Cast iron boots, brass bearing caps and capstan guards."""
begin('IronBoot')
# A boot tapers in two directions. Five cleats meet the terrain.
outline=[(.58,-1,.74),(.96,-.69,.93),(1,.42,1),(.76,.91,1),(.39,1.05,.94),(-.39,1.05,.94),(-.76,.91,1),(-1,.42,1),(-.96,-.69,1),(-.58,-1,.76)]
loft([((0,h,0),x,z,k) for h,x,z,k in [(.036,.759,.959,.31),(.167,.818,1.018,.51),(.313,.811,1,1),(.356,.761,.976,.74)]],outline,ink,stone)
for i in range(5):box((0,.108,-.717+.357*i),(1.492,.216,.286),'26303b',metal)
loft([((0,h,0),x,z,k) for h,x,z,k in [(.32,.78,.97,.52),(.39,.814,.99,1),(.52,.693,.881,1.1),(.632,.593,.708,1.28)]],outline,patina,slate)
loft([((0,h,0),x,z,k) for h,x,z,k in [(.312,.792,.986,.68),(.385,.833,1.013,1.25),(.414,.797,.997,1)]],outline,brass,metal)
turned(0,.54,0,[(0,.566,.73),(.142,.654,.86),(.201,.582,1.18),(.253,.546,.87),(.278,.491,1.11),(.373,.462,1.16)],iron)
for y in (.71,.816):hoop((0,y,0),.577,.047,gold,up)
for j in range(8):
    a=j*pi/4
    x,z=.499*sin(a),.55*cos(a)
    rod((x,.58,z),(x,.685,z),.062,brass,metal,6)
finish()
begin('Bearing')
rod((0,0,-.55),(0,0,.55),.65,iron,metal,18)
for s in sides:
    for z,r,c in [(.54,.652,bronze),(.638,.586,iron),(.714,.446,jade),(.813,.322,ink),(.867,.233,gold)]:
        rod((0,0,s*(z-.05)),(0,0,s*(z+.059)),r,c,metal,20)
    hoop((0,0,.774*s),.42,.04,gold)
    for i in range(10):
        x,y=.512*sin(tau*i/10),.512*cos(tau*i/10)
        rod((x,y,s*.632),(x,y,s*.736),.047,brass,metal,6)
    blob((0,0,s*.927),(.156,.156,.062),jade,slate)
finish()
begin('Hinge')
turned(0,0,0,[(-.459,.349,.61),(-.377,.406,.77),(-.288,.48,1.22),(.162,.369,.91),(.248,.391,.81),(.428,.332,.467)],iron,metal,8)
for i in range(4):
    a=i*pi/2
    x,z=.423*sin(a),.423*cos(a)
    beam((x,-.277,z),(x*.83,.248,z),.221,.253,jade,slate)
    for h in (-.29,.263):rod((x*.97,h,z*.97),(x*.97,h+.025,z*.97),.144,bronze,metal,8)
for y,r in [(-.334,.45),(-.297,.489),(.231,.407),(.275,.382)]:
    rod((0,y,0),(0,y+.037,0),r,brass,metal,12)
for s in sides:
    rod((s*.46,-.317,s*.39),(s*.46,.37,s*.39),.092,brass)
    rod((s*.46,-.259,s*.39),(s*.46,-.007,s*.39),.125,ink)
finish()
begin('Breech')
# Covers the rear only. Traverse and firing paths stay with the existing mount.
box((0,.08,.865),(1.405,.946,.354),iron,metal)
box((0,.104,1.044),(1.183,.72,.072),jade,slate)
for x in (-.59,.59):
    box((x,.104,1.092),(.085,.804,.063),gold,metal)
    for y in (-.167,.417):rod((x,y,1.118),(x,y,1.153),.041,ink,metal,7)
for y in (-.244,.471):box((0,y,1.103),(1.12,.062,.071),brass,metal)
for s in sides:
    for j in range(5):
        box((s*.392,-.08+.084*j,1.088),(.21,.044,.08),ink,metal)
# Recessed cooling fins wrap around the broad sides of the launcher.
for s in sides:
    box((s*.743,.107,-.058),(.061,.85,1.78),jade,slate)
    for y in (-.299,.51):
        box((s*.79,y,-.044),(.075,.063,1.794),gold,metal)
    for z in (-.854,.66):
        box((s*.78,.13,z),(.09,.901,.083),bronze,metal)
        for y in (-.218,.41):rod((s*.812,y,z),(s*.866,y,z),.044,brass,metal,6)
    for j in range(5):
        box((s*.803,-.104+j*.117,-.484),(.061,.046,.44),ink,metal)
    for x,r,c in [(.78,.328,bronze),(.847,.297,gold),(.887,.236,ink),(.912,.169,jade),(.938,.117,brass)]:
        rod((s*(x-.025),.098,.199),(s*(x+.032),.098,.199),r,c,metal,16)
    for i in range(8):
        a=pi*.25*i
        y,z=.098+.267*cos(a),.199+.267*sin(a)
        rod((s*.86,y,z),(s*.92,y,z),.023,ink,metal,6)
badge(0,.108,1.172,.224)
finish()

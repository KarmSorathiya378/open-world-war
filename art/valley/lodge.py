"""Laminated roof wings, lantern gallery and storm shutters."""
def shingles(a,b,z,length,tint,thick=.11):
    # Thickness tapers from the clipped nose to the buried edge.
    x,y=a;u,v=b
    beam((x,y,z),(u,v,z),length,thick,tint,slate,.23,Z)

def flowerbed(x,y,z):
    box((x,y,z),(1.12,.24,.29),jade)
    for h in (-.09,.1):box((x,y+h,z+.155),(1.18,.046,.048),gold,metal)
    for i in range(15):
        dx=x+rand(-.51,.51);dy=y+rand(.11,.26)
        blob((dx,dy,z+.08),(.1,.12,.13),pick(['537734','587538','89a448']),leaf,6,3,.26)
        if i%2:blob((dx,dy+.085,z+.126),(.08,.079,.076),pick(['eb5030','fff8b0','f69125']),stone,7,4,.2)

def lodge():
    begin('Kestrel')
    box((0,-.19,0),(6.46,.56,5.96),ink,metal)
    for i in range(-12,13):
        box((i*.253,.13,0),(.247,.137,5.92),pick(cedars))
    # Carved keel, broad fenders and steam manifolds.
    for s in sides:
        for h,d,c in [(-.61,.1,bronze),(-.46,.21,iron),(-.24,.17,dark),(-.073,.09,brass),(.057,.14,oak)]:
            box((0,h,2.96*s),(6.55,d,.16),c,wood if c in (dark,oak) else metal)
            box((3.22*s,h,0),(.16,d,5.97),c,wood if c in (dark,oak) else metal)
        for i in range(-10,11):
            x=i*.297
            box((x,-.286,s*3.05),(.128,.328,.05),iron,metal)
            rod((x,-.296,s*3.04),(x,-.296,s*3.11),.041,brass,metal,8)
        for z in (-2.29,2.29):
            box((s*2.88,-.37,z),(.9,.83,.99),iron,metal)
            for a in [-.7,-.21]:
                box((s*2.9,a,z),(.94,.085,1.02),bronze,metal)
            for dx in (-.18,0,.18):
                tube([(s*(2.57+dx),-.25,z-.18),(s*(2.6+dx),-.71,z-.075),(s*(2.22+dx),-1,z+.18),(s*(1.64+dx),-.94,z+.28),(s*(1.56+dx),-.41,z+.28)],.069,bronze)
        for k in range(3):
            x=s*(.7+k*.54)
            rod((x,-.62,-2.51),(x,-.62,2.51),.255,iron,metal,12)
            for z in (-2.46,0,2.46):rod((x,-.62,z-.078),(x,-.62,z+.078),.276,brass)
    # Continuous siding. Recessed glazed lantern bays between load bearing stiles.
    box((0,1.7,0),(4.31,3.03,4.5),dark)
    for s in sides:
        for j in range(13):
            y=.31+j*.232
            box((0,y,2.27*s),(4.32,.221,.16),pick(cedars))
            box((2.12*s,y,0),(.16,.221,4.49),pick(cedars))
        for f in sides:
            x=2.19*s;z=2.29*f
            box((x,1.68,z),(.28,3.32,.27),dark)
            for h in (.43,.7,2.73,3.05):box((x,h,z),(.318,.089,.314),brass,metal)
            beam((x,2.1,z),(x+s*.53,2.99,z),.194,.189,dark)
            beam((x,2.25,z),(x,3.16,z+f*.46),.183,.16,oak)
        for a in [-1.21,1.21]:
            box((a,1.79,s*2.391),(1.35,1.45,.106),dark)
            box((a,1.79,s*2.45),(1.11,1.236,.03),sun,light)
            for dx in [-.585,-.188,.188,.585]:
                box((a+dx,1.79,s*2.5),(.054 if abs(dx)<.3 else .115,1.32,.085),dark)
            for h in (1.148,1.87,2.427):
                box((a,h,s*2.493),(1.32,.081,.101),dark)
            box((a,2.531,s*2.5),(1.52,.124,.32),oak)
            if s>0:flowerbed(a,1.039,2.645)
        for a in (-1.12,.17,1.46):
            box((s*2.241,1.76,a),(.16,1.42,1.15),dark)
            box((s*2.333,1.75,a),(.058,1.14,.93),sun,light)
            for dz in (-.5,0,.5):
                box((s*2.349,1.77,a+dz),(.11,1.24,.07),dark)
            for h in (1.151,1.889,2.378):
                box((s*2.36,h,a),(.141,.07,1.13),dark)
            box((s*2.37,2.493,a),(.316,.167,1.25),patina,slate)
        # Exterior door with gilded hinges and oculus.
        box((0,1.28,s*2.42),(1.077,2.22,.164),dark)
        for j in range(-2,3):
            box((j*.164,1.27,s*2.523),(.157,2.04,.084),pick(['146868','1a646a','236f70']))
        for h in (.45,1.41,2.26):box((0,h,s*2.57),(.854,.069,.06),bronze,metal)
        rod((0,1.88,s*2.551),(0,1.88,s*2.611),.243,sun,light,20)
        hoop((0,1.88,s*2.621),.247,.045,gold)
        blob((.28,1.17,s*2.611),(.043,.063,.068),gold,metal)
        # Ridged swept slate eaves with a bright copper lip.
        def roof(t):return (s*(1.41+1.45*t),4.534-2.56*t+1.07*t*t)
        for j in range(7):
            a,b=roof(j/7),roof((j+1.24)/7)
            for i in range(12):
                shingles(a,b,-2.601+i*.47+.067*(j%2),.464,pick(['155965','277a7e','1d6d76','357f7b','376c78']),.14)
            if j in [0,6]:shingles(a,b,0,5.682,brass,.105)
        x,y=roof(1.05)
        tube([(x,y-.08,-2.9),(x,y-.18,-2.5),(x,y-.19,.31),(x,y-.15,2.45),(x,y-.012,2.95)],.114,brass)
        for sign in sides:
            for j in range(6):
                a,b=roof(j/6),roof((j+1)/6)
                beam((*a,sign*2.872),(*b,sign*2.872),.206,.246,dark)
                beam((*a,sign*2.98),(*b,sign*2.98),.062,.096,gold,metal)
        # Raised brow over the gable, flared ends and painted compass.
        for j in range(10):
            w=2.21-.099*j
            box((0,3.065+.145*j,2.382*s),(2*w,.142,.255),pick(cedars))
        for j in range(5):
            w=1.35-.27*j
            box((0,4.476+.166*j,2.409*s),(2*w,.18,.29),dark)
        for sign in sides:
            def brow(t):return(sign*(1.53*t),5.323-1.26*t+.378*t*t)
            for j in range(6):
                a,b=brow(j/6),brow((j+1.1)/6)
                shingles(a,b,s*2.547,.796,pick(['166476','23646e','418984']),.186)
                beam((*a,s*2.942),(*b,s*2.942),.098,.091,gold,metal)
            beam((sign*1.76,3.279,2.536*s),(sign*.394,4.381,2.536*s),.135,.14,dark)
        box((0,3.081,2.506*s),(4.42,.188,.197),dark)
        box((0,3.18,2.578*s),(4.45,.054,.087),brass,metal)
        if s>0:badge(0,4.04,2.674,.729)
        else:
            hoop((0,4.04,-2.674),.706,.081,gold)
            rod((0,4.04,-2.68),(0,4.04,-2.6),.589,sun,light,24)
        for sign in sides:
            x=sign*2.202
            box((x,2.62,s*2.612),(.16,.165,.69),dark)
            lamp(x,1.902,s*2.81,1.21)
        # Belaying pins and rope, clearing the rear gangway.
        for j in [-3,-2,-1,1,2,3]:
            x=j*.996
            box((x,.68,s*2.933),(.126,1.24,.14),dark)
            turned(x,1.215,s*2.933,[(-.053,.116,.6),(.05,.135,.9),(.104,.078,1)],gold)
            if j in (-3,-2,1,2):
                for h in (.65,1.069):
                    tube([(x+t*.996,h-.125*sin(t*pi),s*2.933) for t in (0,.25,.5,.75,1)],.033,'c59362',stone,5)
        for j in (-2,2):
            beam((s*3.128,1.095,j*.327),(s*3.128,1.095,j*1.477),.126,.166,dark)
            for n in range(5):
                box((s*3.128,.63,j*(.391+.266*n)),(.11,1.02,.119),bronze,metal)
        # Raised wings leave the existing roof hatch and crown mount accessible.
        box((s*1.478,4.422,0),(.396,.16,5.49),dark)
        for i in range(7):rod((s*1.52,4.45,i*.824-2.47),(s*1.52,5.147,i*.824-2.47),.044,ink)
        for h in (4.78,5.149):rod((s*1.52,h,-2.57),(s*1.52,h,2.57),.052,gold)
    for j in range(-6,7):
        x=j*.211
        for a,b in ([(-2.55,.801),(2.025,2.55)] if abs(j)<=2 else [(-2.55,2.55)]):
            box((x,4.36,(a+b)/2),(.203,.174,b-a),pick(cedars))
    turned(-1.39,4.44,.57,[(0,.44,.6),(.21,.47,1),(.34,.324,.81),(1.32,.288,1),(1.5,.395,1),(2.03,.363,1),(2.16,.461,1)],iron)
    for y,r in [(4.75,.42),(5.433,.329),(5.864,.411),(6.423,.422),(6.61,.481)]:
        rod((-1.39,y,.57),(-1.39,y+.087,.57),r,brass)
    for j in range(6):
        a=tau*j/6
        x=-1.39+.372*sin(a);z=.57+.372*cos(a)
        rod((x,6.617,z),(x,7.019,z),.034,bronze)
    turned(-1.39,7,.57,[(-.05,.58,.74),(.009,.599,1),(.285,.14,1.15),(.376,.1,1)],patina)
    finish()
lodge()

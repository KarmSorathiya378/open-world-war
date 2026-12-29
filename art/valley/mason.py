"""Three gabled village houses and a broad arched crossing."""
def cottage(name,paint,roofc,high):
    begin(name)
    box((0,1.34,0),(5.36,4.13,4.742),paint,stone)
    for s in sides:
        for y in (.118,.502,2.944,3.32):
            box((0,y,2.389*s),(5.603,.183,.225),dark)
            box((s*2.714,y,0),(.198,.183,4.882),dark)
        for f in sides:
            box((2.674*s,1.504,2.36*f),(.251,3.841,.24),dark)
            box((s*1.061,1.557,2.387*f),(.169,3.127,.194),dark)
            beam((s*1.129,.503,2.416*f),(s*2.661,2.975,2.416*f),.153,.136,oak)
            for x,z,w,d in [(1.779*s,2.566*f,.812,.122),(s*2.829,f*1.22,.119,.927)]:
                box((x,1.837,z),(w,1.093,d),sun,light)
                for y in (1.334,1.936,2.391):
                    box((x,y,z),(w+.15,.103,d+.159),dark)
                box((x,1.88,z),(.171,1.141,.183),dark)
        beam((0,6.21+high,2.511*s),(0,3.171,2.511*s),.16,.154,dark)
        # Painted plaster gable and exposed carved rafters.
        face([vertex((x,y,s*2.36),paint) for x,y in [(-2.679,3.33),(0,6.26+high),(2.679,3.33)]],stone)
        for j in range(8):
            def edge(t):return (s*3.24*t,6.663+high-(4.61+high)*t+1.045*t*t)
            a=edge(j/8);b=edge((j+1.23)/8)
            shingles(a,b,0,5.82,rgb(roofc,rand(.82,1.19)),.184)
            for f in sides:beam((*a,f*2.948),(*b,f*2.948),.18,.211,oak)
    box((0,1.17,2.674),(1.483,2.432,.131),jade)
    for x in (-.71,.71):box((x,1.197,2.807),(.172,2.502,.194),dark)
    box((0,2.496,2.711),(2.069,.257,.762),oak)
    rod((0,4.308,2.486),(0,4.308,2.647),.522,sun,light,14)
    hoop((0,4.308,2.68),.576,.108,oak)
    box((1.576,5.724+high,1.02),(.694,2.872,.721),'87453a',stone)
    box((1.576,7.213+high,1.02),(.931,.25,.913),dark)
    if high:
        box((0,7.965,-.761),(2.566,3.146,2.618),paint,stone)
        for s in sides:
            for f in sides:box((s*1.286,8.02,-.761+f*1.279),(.253,3.227,.227),dark)
            for y in (7.288,9.13):box((0,y,-.761),(2.944,.21,2.946),oak)
            rod((0,8.194,-.761+1.259*s),(0,8.194,-.761+1.415*s),.601,sun,light,12)
        turned(0,9.12,-.761,[(0,2.569,.8),(.652,1.61,.94),(1.734,.907,1),(4.181,.117,1.23)],roofc,slate,8)
        blob((0,13.515,-.761),(.288,.36,.288),gold,metal)
    finish()
cottage('Bakehouse','f1b870','aa4825',0)
cottage('Belfry','f7dca7','225161',.62)
cottage('Boathouse','cf8055','2b7276',0)

begin('Crossing')
def rise(z):return .499*(1-(z/12)**2)
for k in range(-22,23):
    z=k*.531
    box((0,rise(z)-.142,z),(13.302,.282,.522),pick(cedars))
for s in sides:
    for k in range(-4,5):
        z=k*2.83
        x=s*6.56
        box((x,rise(z)-.905,z),(.413,4.288,.411),dark)
        turned(x,rise(z)+1.198,z,[(-.054,.352,.5),(.194,.336,1),(.241,.21,1.2)],brass,metal,8)
        if k in [-4,4]:lamp(x,rise(z)+1.445,z,1.497)
        if k<4:
            for y in (-.54,.66,1.166):
                beam((x,rise(z)+y,z),(x,rise(z+2.83)+y,z+2.83),.313,.174,oak)
            for t in sides:beam((x,rise(z)-1.34,z+1.414+t*1.417),(x,rise(z)-.397,z+1.417-t*1.416),.179,.21,oak)
finish()

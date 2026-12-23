"""Generate CraveOS's layered, vertex-painted paneer illustration. Requires NumPy."""
import numpy as n, json, struct
from pathlib import Path
rng=n.random.default_rng(42)
tau=n.pi*2
doc=dict(asset=dict(version="2.0",generator="CraveOS kitchen"),scene=0,scenes=[dict(nodes=[])],nodes=[],meshes=[],materials=[],bufferViews=[],accessors=[])
buf=bytearray()

def accessor(a,format,kind,normalized=False):
    a=n.ascontiguousarray(a)
    view=len(doc["bufferViews"])
    doc["bufferViews"].append(dict(buffer=0,byteOffset=len(buf),byteLength=a.nbytes))
    buf.extend(a.tobytes())
    buf.extend(bytes(-len(buf)%4))
    d=dict(bufferView=view,componentType=format,count=len(a),type=kind)
    if kind=="VEC3":d.update(min=a.min(0).tolist(),max=a.max(0).tolist())
    if normalized:d.update(normalized=True)
    doc["accessors"].append(d)
    return view

def begin():
    global parts
    parts=[]

def finish(name,rough=.62):
    k=len(doc["nodes"])
    pos,normal,color,index=[n.concatenate(items) for items in zip(*parts)]
    attr=dict(POSITION=accessor(pos.astype("<f4"),5126,"VEC3"),NORMAL=accessor(normal.astype("<f4"),5126,"VEC3"),COLOR_0=accessor((255*n.clip(color,0,1)**2.2).round().astype("u1"),5121,"VEC3",True))
    doc["materials"].append(dict(doubleSided=True,pbrMetallicRoughness=dict(metallicFactor=0,roughnessFactor=rough)))
    doc["meshes"].append(dict(primitives=[dict(attributes=attr,indices=accessor(index.astype("<u2"),5123,"SCALAR"),material=k)]))
    doc["nodes"].append(dict(mesh=k,name=name))
    doc["scenes"][0]["nodes"].append(k)

def surface(x,y,z,c):
    p=n.stack(n.broadcast_arrays(x,y,z),axis=-1)
    m,l,_=p.shape
    a=n.gradient(p,axis=0)
    b=n.roll(p,-1,axis=1)-n.roll(p,1,axis=1)
    norm=n.cross(a,b)
    norm/=n.maximum(1e-12,n.linalg.norm(norm,axis=2,keepdims=True))
    i=n.arange((m-1)*l).reshape(m-1,l)
    j=n.roll(i,-1,axis=1)
    faces=n.stack([i,i+l,j,j,i+l,j+l],-1).flatten()+sum(len(t[0]) for t in parts)
    assert faces.max()<65535
    parts.append((p.reshape(-1,3),norm.reshape(-1,3),n.broadcast_to(c,p.shape).reshape(-1,3),faces))

def grid(m=32,l=120):
    return n.linspace(-n.pi/2+.001,n.pi/2-.001,m)[:,None],n.arange(l)[None,:]*tau/l

def paint(hexcode,shade):
    return n.array(list(bytes.fromhex(hexcode)))/255*shade[...,None]

def wobble(t,h):
    return .013*n.sin(5*t+h)+.006*n.sin(11*t-4*h)+.003*n.cos(23*t+h)

def bread(top):
    begin()
    h,t=grid(56,144)
    r=1.30*n.cos(h)**.62*(1+wobble(t,h))
    y=n.sin(h)
    if top:
        v=.49+n.where(y>0,.76*y,.125*y)+wobble(t,h)*r
        browning=n.clip(y*2+.4,0,1)
    else:
        v=-.94+n.sign(y)*.212*abs(y)**.65+wobble(t,h)
        browning=n.clip(.28-y,0,1)
    grain=rng.normal(0,.019,r.shape)
    shade=(.76+.19*n.clip(y*2,0,1) if top else .91)+grain+.06*n.sin(7*t+4*h)*n.sin(h*5)+.018*n.sin(17*t+7*h)
    c=paint("ffcc79",shade)*(1-browning[...,None])+paint("e77821",shade)*browning[...,None]
    surface(r*n.cos(t),v,r*n.sin(t),c)
    if top:
        for i in range(205):
            a=rng.random()*tau
            d=n.arccos(rng.uniform(.14,.987))
            p=n.array([n.cos(a),0,n.sin(a)])
            tangent=n.array([-n.sin(a),0,n.cos(a)])
            r=1.3*n.cos(d)**.62*(1+wobble(a,d))
            center=p*r+[0,.496+.76*n.sin(d)+wobble(a,d)*r,0]
            slope=.76*n.cos(d)/(.62*r*n.tan(d))
            up=p*slope+[0,1,0]
            up/=n.linalg.norm(up)
            side=n.cross(tangent,up)
            rot=rng.random()*tau
            u,w=grid(6,9)
            X=.052*n.cos(u)*n.cos(w)
            Z=.021*n.cos(u)*n.sin(w)
            point=center+up*(.014*n.sin(u))[...,None]+tangent*(X*n.cos(rot)-Z*n.sin(rot))[...,None]+side*(X*n.sin(rot)+Z*n.cos(rot))[...,None]
            surface(*point.transpose(2,0,1),paint("ffe8ae",1+.08*n.sin(u)))
    finish("Brioche" if top else "Base",.48)

bread(False)
begin()
for i in range(3):
    t=n.arange(240)[None,:]*tau/240
    d=n.linspace(.02,1,24)[:,None]
    r=d*(1.34+.14*n.sin(7*t+i)+.06*n.sin(29*t+i)+.03*n.sin(61*t))
    y=-.73+i*.065+d**3*(.10*n.sin(14*t+i)+.052*n.cos(31*t+2*i)+.04*n.sin(59*t))
    surface(r*n.cos(t),y,r*n.sin(t),paint(["58a320","7ebb20","a3d52b"][i],.47+.47*d+.06*n.cos(30*t)))
finish("Greens")
begin()
h,t=grid(58,192)
r=1.205*n.cos(h)**.32*(1+.031*n.cos(4*t)+wobble(t,h)+rng.normal(0,.007,(58,192)))
x,z=r*n.cos(t),r*n.sin(t)
y=-.37+.255*n.sign(h)*abs(n.sin(h))**.35+wobble(t,h)+rng.normal(0,.006,r.shape)
sear=n.clip((n.sin(x*19+z*7)+.26*n.sin(z*40)+rng.normal(0,.35,r.shape))*.9,0,1)
surface(x,y,z,paint("f59835",.92-.64*sear+rng.normal(0,.085,r.shape)))
finish("Paneer")
for ring in [False,True]:
    begin()
    for i in range(6):
        a=i*tau/6+.26
        h,t=grid(28,80)
        if ring:
            r=.49+.055*n.cos(h*2)
            y=.225+.061*n.sin(2*h)+.066*n.sin(t+a)
            color=paint("c94194",.9+.27*n.sin(h*2))
        else:
            r=.636*n.cos(h)**.34
            y=.067+.091*n.sign(h)*abs(n.sin(h))**.51+.075*n.sin(t+a)*r
            color=paint("f02410",.71+.16*n.sin(h)+.07*n.sin(t*7))
        surface(.73*n.cos(a)+r*n.cos(t),y,.73*n.sin(a)+r*n.sin(t),color)
    finish("Onion" if ring else "Tomato",.34)
begin()
h,t=grid()
r=1.234*n.cos(h)**.42
surface(r*n.cos(t),.355+.069*n.sin(h)-.12*n.maximum(0,n.sin(9*t))**8*r,r*n.sin(t),paint("a3c84d",.95+.09*n.sin(h)))
finish("Chutney")
bread(True)
doc["buffers"]=[dict(byteLength=len(buf))]
js=json.dumps(doc,separators=(",",":")).encode()
js+=b" "*(-len(js)%4)
Path("apps/web/public/food/paneer.glb").write_bytes(struct.pack("<4s4I",b"glTF",2,28+len(js)+len(buf),len(js),0x4e4f534a)+js+struct.pack("<II",len(buf),0x004e4942)+buf)

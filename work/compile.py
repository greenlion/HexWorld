from ctypes import *
import re,sys
root='/Applications/Visual Studio Code.app/Contents/Frameworks/Electron Framework.framework/Versions/A/Libraries/'
linux=sys.platform.startswith('linux')
E=CDLL('libEGL.so.1' if linux else root+'libEGL.dylib')
G=CDLL('libGLESv2.so.2' if linux else root+'libGLESv2.dylib')
P=c_void_p;I=c_int
def fn(lib,name,r,*args):
 f=getattr(lib,name); f.restype=r;f.argtypes=args;return f
def arr(*a):return (I*len(a))(*a)
dp=fn(E,'eglGetPlatformDisplay',P,I,P,P)
init=fn(E,'eglInitialize',I,P,P,P)
for mode in ([0x31DD] if linux else [0x3489,0x3450,0x33AE,0x320D]):
 d=dp(mode,None,None) if linux else dp(0x3202,None,(c_long*3)(0x3203,mode,0x3038))
 print(hex(mode),d)
 if init(d,None,None):break
else:raise RuntimeError(hex(E.eglGetError()))
conf=P(); n=I()
assert fn(E,'eglChooseConfig',I,P,P,P,I,P)(d,arr(0x3025,24,0x3033,1,0x3040,64,0x3038),byref(conf),1,byref(n)) and n.value
s=fn(E,'eglCreatePbufferSurface',P,P,P,P)(d,conf,arr(0x3057,800,0x3056,500,0x3038))
c=fn(E,'eglCreateContext',P,P,P,P,P)(d,conf,None,arr(0x3098,3,0x33ac,1,0x3038))
if not c:c=fn(E,'eglCreateContext',P,P,P,P,P)(d,conf,None,arr(0x3098,3,0x3038))
assert fn(E,'eglMakeCurrent',I,P,P,P,P)(d,s,s,c)
print(fn(G,'glGetString',c_char_p,I)(0x1f01))
text=open(sys.argv[1]).read()
progs=[]
for name,v,f in re.findall(r'const (\w+)=program\(`(.*?)`,`(.*?)`\);',text,re.S):
 p=G.glCreateProgram();progs.append(p)
 for typ,src in [(0x8b31,v),(0x8b30,f)]:
  sh=G.glCreateShader(typ);st=c_char_p(('#version 300 es\nprecision highp float;\n'+src).encode())
  G.glShaderSource(sh,1,byref(st),None);G.glCompileShader(sh)
  buf=create_string_buffer(2048);G.glGetShaderInfoLog(sh,2048,None,buf);print(name,typ,buf.value)
  G.glAttachShader(p,sh)
 G.glLinkProgram(p);ok=I();G.glGetProgramiv(p,0x8b82,byref(ok));G.glGetProgramInfoLog(p,2048,None,buf);print('link',ok.value,buf.value);assert ok.value
assert len(progs)==4
if '--shaders-only' in sys.argv: sys.exit(0)
# The capture script records only the terrain passes.
progs=progs[:3]
import math,json
cam=json.load(open('work/camera.json'))
globals().update(cam)
a,b,c,d=math.sin(yaw),math.cos(yaw),math.cos(tilt),math.sin(tilt)
G.glViewport(0,0,800,500);G.glClear(0x4100)
def upload(idx,target):
 raw=open('work/frame'+str(idx),'rb').read();buf=I();G.glGenBuffers(1,byref(buf));G.glBindBuffer(target,buf);G.glBufferData(target,len(raw),c_char_p(raw),0x88e4);return len(raw)
for k,p in enumerate(progs):
 G.glUseProgram(p)
 u=lambda n:G.glGetUniformLocation(p,n.encode())
 G.glUniformMatrix3fv(u('basis'),1,0,(c_float*9)(b,0,a,-a*d,c,b*d,a*c,d,-b*c))
 G.glUniform1f(u('aspect'),c_float(1.6))
 if k==0:G.glDrawArrays(4,0,3);continue
 G.glEnable(0xb71);G.glUniform3f(u('eye'),c_float(X),c_float(Y),c_float(Z));G.glUniform2f(u('center'),c_float(X),c_float(Z));G.glUniform1f(u('span'),c_float(halfSpan));G.glUniform1f(u('datum'),c_float(datum))
 G.glUniform2f(u('canyonOrigin'),c_float(canyonX),c_float(canyonZ))
 G.glUniform2f(u('canyonScale'),c_float(canyonScaleX),c_float(canyonScaleZ))
 for j in range(len(surfaces) if k==1 else 6):
  vao=I();G.glGenVertexArrays(1,byref(vao));G.glBindVertexArray(vao)
  if k==1:
   size=upload(12+j,0x8892)
   surface=surfaces[j]
   stride=12 if surface else 40
   for h in range(2 if surface else 3):
    typ=[0x1402,0x1401][h] if surface else 0x1406
    G.glEnableVertexAttribArray(h);G.glVertexAttribPointer(h,2 if h==2 else 4,typ,0,stride,P((8 if surface else 16)*h));G.glVertexAttribDivisor(h,1)
   G.glUniform1i(u('surface'),int(surface));G.glDrawArraysInstanced(5 if surface else 4,0,6 if surface else 60,size//stride)
  else:
   upload(2*j,0x8892);G.glEnableVertexAttribArray(0);G.glVertexAttribPointer(0,3,0x1406,0,12,P(0));size=upload(2*j+1,0x8893);G.glDrawElements(4,size//4,0x1405,None)
  assert not G.glGetError()
out=create_string_buffer(800*500*4);G.glReadPixels(0,0,800,500,0x1908,0x1401,out)
open('work/frame.raw','wb').write(out.raw)

from PIL import Image; import numpy as np, sys
from collections import deque
F=np.load(sys.argv[1]).astype(int); OUT=sys.argv[2]
n,h,w,_=F.shape
# --- background mask (flood fill from border, navy-ish & blue-dominant) ---
bg=np.array([25,30,60])
def isbg(c): return np.abs(c-bg).sum()<34 and c[2]-c[0]>18
def mask(fr):
  m=np.zeros((h,w),bool); q=deque()
  for y in range(h):
    for x in (0,w-1): q.append((y,x))
  for x in range(w): q.append((0,x))
  while q:
    y,x=q.popleft()
    if m[y,x] or not isbg(fr[y,x]): continue
    m[y,x]=True
    for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
      yy,xx=y+dy,x+dx
      if 0<=yy<h and 0<=xx<w and not m[yy,xx]: q.append((yy,xx))
  return m
bgm=mask(F[0])
# --- shared palette (median cut on frame 0 fg + mouth areas) ---
# greedy clustering by frequency: noise snaps to common colors, distinct accents survive
T=float(sys.argv[3]) if len(sys.argv)>3 else 22
pix=np.concatenate([f[~bgm] for f in F])
cols,cnt=np.unique(pix,axis=0,return_counts=True)
order=np.argsort(-cnt); pal=[]; acc=[]
for i in order:
  c=cols[i].astype(float)
  if pal:
    d=np.sqrt(((np.array(pal)-c)**2).sum(1)); j=d.argmin()
    if d[j]<T: continue
  pal.append(c)
pal=np.array(pal); print('palette size', len(pal))
def quant(fr):
  d=((fr[:,:,None,:]-pal[None,None])**2).sum(3); return pal[d.argmin(2)]
Q=[quant(f) for f in F]
# --- mouth region: where frames 1/2 differ from 0 in lower face ---
x0,y0,x1,y1=[int(v) for v in sys.argv[4].split(',')]
print('mouth box', (x0,y0,x1,y1))
mouths=[]
for k in range(3):
  fr=Q[0].copy(); fr[y0:y1+1,x0:x1+1]=Q[k][y0:y1+1,x0:x1+1]; mouths.append(fr)
# --- eyes: find bright sclera blobs in upper face ---
lum=Q[0].sum(2)
ey=slice(int(h*0.25),int(h*0.42))
white=(lum>600)&~bgm
wy,wx=np.where(white[ey]); wy=wy+ey.start
print('white px', list(zip(wx.tolist(),wy.tolist())))
np.save(OUT+'_parts.npy', dict(Q=np.stack(mouths), bgm=bgm, pal=pal), allow_pickle=True)
def save(frs, name, scale=8):
  sheet=np.zeros((h,w*len(frs),4),'uint8')
  for i,fr in enumerate(frs):
    sheet[:,i*w:(i+1)*w,:3]=fr; sheet[:,i*w:(i+1)*w,3]=np.where(bgm,0,255)
  Image.fromarray(sheet).save(name)
  big=Image.fromarray(sheet).resize((w*len(frs)*scale,h*scale),Image.NEAREST)
  chk=Image.new('RGBA',big.size,(70,160,90,255)); chk.alpha_composite(big); chk.save(name.replace('.png','_preview.png'))
save(mouths, OUT+'_mouths.png')

from PIL import Image; import numpy as np, sys
SRC, OUT = sys.argv[1], sys.argv[2]
im=np.array(Image.open(SRC).convert('RGB')).astype(float)
P=7.06; PY=7.1
frames=[(0,457,6.75),(455,905,6.75),(907,1357,5.75)]
Y0=60+4.0; Y1=711
lows=[]
for a,b,ox in frames:
  x0=a+ox
  nx=int((b-x0)//P); ny=int((Y1-Y0)//PY)
  low=np.zeros((ny,nx,3))
  for j in range(ny):
    for i in range(nx):
      cx=x0+(i+0.5)*P; cy=Y0+(j+0.5)*PY
      blk=im[int(cy-2):int(cy+3), int(cx-2):int(cx+3)].reshape(-1,3)
      low[j,i]=np.median(blk,0)
  lows.append(low)
w=min(l.shape[1] for l in lows); h=min(l.shape[0] for l in lows)
lows=[l[:h,:w] for l in lows]
print('native size', w, h)
# align frames 2,3 to 1 using upper part (eyes/hair), mouth excluded
def score(a,b): return np.abs(a-b).mean()
base=lows[0]
aligned=[base]
for l in lows[1:]:
  best=None
  for dy in range(-3,4):
    for dx in range(-3,4):
      s=score(base[8:h//2, 8:w-8], np.roll(np.roll(l,dy,0),dx,1)[8:h//2, 8:w-8])
      if best is None or s<best[0]: best=(s,dy,dx)
  print('shift',best)
  aligned.append(np.roll(np.roll(l,best[1],0),best[2],1))
np.save(OUT, np.stack(aligned))
for k,l in enumerate(aligned):
  Image.fromarray(l.clip(0,255).astype('uint8')).resize((w*8,h*8),Image.NEAREST).save(f'{OUT}_raw{k}.png')

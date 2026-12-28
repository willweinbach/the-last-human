"""Lay out matched frames in a self-contained proof book. The native PNGs stay unchanged."""
import os,json,hashlib
from pathlib import Path
from urllib.parse import unquote
from PIL import Image
from reportlab.pdfgen import canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.lib.colors import HexColor
root=Path(__file__).resolve().parents[1]
cache=root/'Work'/'Pages';cache.mkdir(exist_ok=True)
out=root/'Kestrel 07 Comparisons.pdf';tmp=cache/'Preview.pdf'
def addfont(name,file):
 pdfmetrics.registerFont(TTFont(name,str(root/'Media'/'Mill'/file)))
addfont('Title','barlow-condensed-600.ttf');addfont('Hero','anton-400.ttf');addfont('Mono','ibm-plex-mono-500.ttf')
frames={v['id']:v for v in json.loads((root/'Review.html').read_text().split('<script id="stills" type="application/json">')[1].split('</script>')[0])}
order='E01 E51 E24 E33 E57 E44 E07 E46 F01 F08 G03 F14 F20 G17 A01 A02 A05 A08 B01 C01 D04'.split()
notes={
'E01':'The entrance canopy throws warm light onto the wet approach. The mountain profile continues behind the roofs.',
'E51':'Beyond the gate, the road now climbs into a stand of conifers. Mist separates the more distant ridges.',
'E24':'Look at the windscreen gasket, paired wipers and the curve of the front wings around the grille.',
'E33':'Both gauges have printed scales, a metal bezel and a separate needle. The shadow under each needle shows its height.',
'E57':'The loading bays have individual lamps. Their reflections break up where water collects on the apron.',
'E44':'Guard rails and service clearances define the route between the equipment housings.',
'E07':'The open register, pen and cup sit on the counter under the reception lights.',
'E46':'The pulls stand clear of the glass on metal spacers. Look through the entry to the waiting area.',
'F01':'Compare the ceiling runs, the cast light below the cabinets and the depth behind the service cart.',
'F08':'Task lighting picks out the recorder and desk, leaving the glazing and adjacent rooms visible beyond it.',
'G03':'Look at the reel hubs, the edge of the display and the light falling from the desk lamp across the keyboard.',
'F14':'The aisle stays centered on the playback unit. Ceiling fixtures reflect along the two banks of equipment.',
'F20':'The overhead mains, instrument panel and service area share the same light. The yellow lines mark the working space.',
'G17':'The safety guard catches the overhead light while the grip and linkage remain visible through it.',
'A01':'The cabinets now have individual trays, floor registers and an overhead service route. The original camera path remains.',
'A02':'The door has a working threshold, full-height jambs, a reader and recessed plate lettering.',
'A05':'The reverse angle shows the opposite end of the aisle and how the cabinet runs meet the floor.',
'A08':'Drive carriers, pull handles, numbered bays and pilot lights replace the earlier banks of plain rectangles.',
'B01':'The emergency control has a sprung linkage, knurled grip, marked travel and a separate service enclosure.',
'C01':'The route passes through a dimensional miniature of the site. This is a graphic sequence within the film.',
'D04':'The signal sequence retains its graphic treatment and motion. It is included as a continuity check.'}
pairs=[k for k in order if k in frames and frames[k]['before']]
assert len(pairs)==sum(bool(f['before']) for f in frames.values())
studies=[('Port hardware','A36','A69','The close view shows the molded boots, strain relief and the unused upper sockets.'),
('Stair and lift','B18','B48','The closer is shown with the fire door open. The lift view looks back across the sill from inside the car.'),
('Roof guard','M01','M02','Both gate barrels seat on the lower support and meet the upper lug. The brass collars separate the moving parts.'),
('Visitor entrance','M03','M04','The cup has a rolled lip and a glazed handle. A turned spacer connects the entry pull to the door.'),
('Air intake','M05','M06','Opposing views show the spun inlet, mounting shoes, motor support and protective grille.'),
('Electrical service','M07','M08','The fuse links are bolted to copper busbars. The overhead leads pass below the supports and enter through molded collars.')]
W,H=1080,520
c=canvas.Canvas(str(tmp),pagesize=(W,H),pageCompression=1)
c.setTitle('Kestrel 07  /  The Last Human');c.setAuthor('The Last Human');c.setSubject('Environment comparisons and component studies')
# Readers choose their own zoom.
paper='#131618';ink='#F3F2EB';sub='#A8B0B3';line='#343A3B';accent='#FF9B60'
def tx(x,y,s,size=11,font='Mono',color=ink,right=False,maxw=None):
 if maxw:size=min(size,size*maxw/max(1,pdfmetrics.stringWidth(s,font,size)))
 c.setFillColor(HexColor(color));c.setFont(font,size)
 (c.drawRightString if right else c.drawString)(x,y,s)
def fill(color,x=0,y=0,w=W,h=H):
 c.setFillColor(HexColor(color));c.rect(x,y,w,h,stroke=0,fill=1)
def pic(url,x,y,w,h,width=1370):
 p=root/unquote(url);s=p.stat()
 key=hashlib.sha256((url+str(s.st_size)+str(width)+str(s.st_mtime_ns)).encode()).hexdigest()[:19]
 jpg=cache/(key+'.jpg')
 if not jpg.is_file():
  with Image.open(p) as src:
   src.thumbnail((width,width),Image.Resampling.LANCZOS)
   src.convert('RGB').save(jpg,'JPEG',quality=93,subsampling=0)
 c.drawImage(str(jpg),x,y,w,h,mask=None,preserveAspectRatio=True,anchor='c')
def mark(title,i):
 c.bookmarkPage(str(i));c.addOutlineEntry(title,str(i));fill(paper)
mark('Kestrel 07',0)
pic(frames['G03']['src'],259,35,799,450,1980)
tx(30,472,'THE LAST HUMAN',13,'Mono',ink)
fill(accent,30,452,42,2)
tx(27,323,'KESTREL',65,'Hero',ink,maxw=209);tx(25,191,'07',125,'Hero',accent)
tx(31,125,'Environment studies',23,'Title');tx(31,95,str(len(pairs))+' MATCHED VIEWS',11,'Mono',sub)
tx(31,74,str(len(studies))+' DETAIL PAIRS',11,'Mono',sub)
tx(31,39,'BLENDER   /   CYCLES',10,'Mono',sub)
c.showPage()
total=len(pairs)+len(studies)
def header(i,group,title,code,note):
 mark(code+'   '+title,i)
 tx(30,489,'KESTREL 07',12,'Mono',accent);tx(165,489,group.upper(),11,'Mono',sub)
 tx(1050,489,f'{i:02d}    /    {total:02d}',11,'Mono',sub,True)
 fill(line,30,473,1020,.75)
 tx(30,425,title,37,'Title');tx(1050,430,code,16,'Mono',accent,True)
 tx(30,59,note,16,'Helvetica',ink,maxw=1017)
def pair(i,key):
 v=frames[key];header(i,v['group'],v['name'],key,notes[key])
 for j,side in enumerate(('before','src')):
  x=(30,548)[j];ver=v['stage'] if j else v['prior']
  tx(x,392,'AFTER' if j else 'BEFORE',11,'Mono',accent if j else sub)
  tx(x+502,392,ver,10.5,'Mono',sub,True)
  pic(v[side],x,98,502,282.375)
 tx(30,25,'MATCHED CAMERA     /     '+v['lens']+' mm     /     FRAME '+str(v['frame'])+'     /     '+str(v['w'])+' × '+str(v['h']),10,'Mono',sub)
 tx(1050,25,'FACILITY IMPORT BASELINE' if v['group']=='Campus' else 'ARCHIVED FILM BASELINE',10,'Mono',sub,True)
 c.showPage()
for i,k in enumerate(pairs,1):pair(i,k)
for i,(title,a,b,note) in enumerate(studies,len(pairs)+1):
 header(i,'Component studies',title,a+'   /   '+b,note)
 for j,key in enumerate((a,b)):
  x=(30,548)[j];v=frames[key];tx(x,392,v['name'].upper(),11,'Mono',accent)
  tx(x+502,392,v['stage'],10.5,'Mono',sub,True)
  pic(v['src'],x,98,502,282.375)
 tx(30,25,'ISOLATED PARTS     /     NEUTRAL STUDIO LIGHT' if a.startswith('M') else 'INSTALLED EQUIPMENT     /     SERVICE POSITION',10,'Mono',sub)
 tx(1050,25,'THE LAST HUMAN',10,'Mono',sub,True)
 c.showPage()
c.save()
tmp.replace(out)
print(out,len(pairs),len(studies),total+1,out.stat().st_size)


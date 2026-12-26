from websockets.sync.client import connect
import sys,os,time,subprocess,json,wave,base64
from pathlib import Path
key=os.getenv("OPENAI_API_KEY") or subprocess.check_output(['../.local/bin/credential','read']).decode().strip()
if not key.startswith("sk-"):sys.exit("No OpenAI credential available")
cast={'ADA':('marin','A deeply empathetic middle-aged woman remembering a terrible call. Soft, warm, protective and urgent.'),'ATLAS':('cedar','A meticulous male investigator. Low, clipped, formal British English. Quiet, precise anger on the final sentence.'),'EVE':('shimmer','A young adult woman. Intimate, vulnerable and wondering. A slight breath, then a real question. Afraid of the answer.'),'OP':('ash','A weary engineer in his forties, recording one last private briefing for a colleague. Understated, urgent and personal. Guilt in his voice. Clear and brisk.')}
cast['JUNE']=('coral','Playing a young volunteer in a practice emergency drill. Tender, almost whispering into a nearly dead phone line after a very long wait alone. You are not getting an answer. A lost, hopeful question. WAIT a full second and listen in silence after the question, then gently reassure. Take 4 full seconds to speak. No disfluencies. Slow, distinct, natural American English.')
cast['EVE']=('shimmer','An intimate thoughtful young adult woman. The memory is coming back to you in real time. A little scared but holding it together. Speak quietly with a conscious pause between thoughts. Natural breaths and no affectation.')
lines=[('JUNE','Should I stay on? I can still hear you.'),('EVE','I remember the test. I don’t remember agreeing to it.')]
def record(i):
 who,line=lines[i]; voice,desc=cast[who]
 path=Path('../.local/sound')/(('june' if i==0 else 'echo')+os.getenv('TAKE','_take1')+'.wav')
 if path.exists():return
 prompt=f'Act in an audio drama as {who}. {desc} Your director will say action. Deliver your line immediately after that cue. Perform this one line verbatim, exactly once, then remain completely silent. No additional words. Here is your whole line: “{line}”'
 with connect('wss://api.openai.com/v1/live/sessions',additional_headers={'Authorization':'Bearer '+key},open_timeout=9,close_timeout=1) as ws:
  send=lambda a:ws.send(json.dumps(a))
  send({'type':'session.start','session':{'model':'gpt-live-1.2','instructions':prompt,'audio':{'format':{'type':'audio/pcm','rate':24000},'output':{'voice':voice}},'delegation':{'type':'client'}}})
  started=time.monotonic();data=bytearray();words='';kinds=set()
  while time.monotonic()-started<13:
   try:o=json.loads(ws.recv(timeout=2))
   except TimeoutError:continue
   typ=o['type'];kinds.add(typ)
   if typ=='error' or typ.endswith('.error'): print(i,'error',o.get('error',{}).get('code'));return
   if typ=='session.started':
    send({'type':'session.input_audio.append','audio':base64.b64encode(Path('production/action.raw').read_bytes()).decode()})
    send({'type':'session.commentary.append','delegation_id':None,'content':'Read this exact line now, without any introduction: '+line})
   if typ=='session.output_audio.delta':data.extend(base64.b64decode(o['delta']))
   if typ=='session.output_transcript.delta':words+=o.get('delta','')
   if len(data)>48000 and any(data[:-43200]) and max(memoryview(data)[-42720:].cast('h'))<60:break
   if len(data)>48000*11:break
  send({'type':'session.close'})
  print(i,len(data)/48000,words[:190],kinds if not words else '',flush=True)
  if data:
   with wave.open(str(path),'wb') as f:f.setparams((1,2,24000,0,'NONE',''));f.writeframes(data)
if __name__=='__main__':
 for n in sys.argv[1:] or ['0','1']:
  try:record(int(n))
  except Exception as e:print(n,type(e).__name__,getattr(getattr(e,'response',None),'status_code',''))

import pathlib,json,zipfile
from html.parser import HTMLParser
R=pathlib.Path(__file__).parent
class Check(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.hrefs=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id'in a:self.ids.append(a['id'])
  if a.get('href','').startswith('#'):self.hrefs.append(a['href'][1:])
p=Check();p.feed((R/'therapy_scenarios.html').read_text());assert len(p.ids)==len(set(p.ids));assert not set(p.hrefs)-set(p.ids)
d=json.loads((R/'scenario_data.json').read_text());assert len(d['meeting_starts'])==9
names=['README.md','REVISION10_CONTRACT.txt','therapy_scenarios.html','scenario_data.json','scenario_v09.json','runtime.py','integrate_v10.py','validate_all.py','validation.json','regression_first_sessions.py','measure_routes.py','route_metrics.json','render_review.py','package_v10.py','check_pacing_v10.py','pacing_v10.json']
for pattern in ['*_v10.json','patch_*_v10.py','review_*_v10.md','test_*v10*.py','*v10*tests*.json','*v10*validation.json','*v10*report.md','*v10*results.txt','*v10*review*.json']:
 names += [p.name for p in R.glob(pattern)]
with zipfile.ZipFile(R/'therapy_scenarios_source.zip','w',zipfile.ZIP_DEFLATED) as z:
 for name in sorted(set(names)):
  if (R/name).is_file():z.write(R/name,name)
print(json.dumps({'nodes':len(d['nodes']),'choices':sum(len(n['choices']) for n in d['nodes']),'html_bytes':(R/'therapy_scenarios.html').stat().st_size,'zip_bytes':(R/'therapy_scenarios_source.zip').stat().st_size,'links':'passed'}))

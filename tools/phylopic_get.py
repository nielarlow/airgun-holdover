import json, sys, os, re, urllib.request
API = 'https://api.phylopic.org'
OUT = sys.argv[1]
picks = {  # key: image uuid
 'pigeon_a': '310b4994-af54-4d7b-93ac-27bbf80f7706', 'pigeon_b': '93124ce1-73c9-4278-bfd4-a29886bc7ca7', 'pigeon_c': 'cbe76bdb-5a89-4577-8472-6af7c2052d70',
 'dove': 'ca42294f-afc5-40a0-b14b-fd81c5b5557d',
 'mynah_a': '8190dab1-09e7-44ca-8b64-87292a9323b9', 'mynah_b': '5441c61a-470c-4bcf-b4c8-b9d87240565b',
 'starling_a': 'cbb965de-4727-43a2-a6fa-868d57f8afd6', 'starling_b': 'abe6d285-8e76-49e6-bf0d-a4c60660d1df',
 'sparrow_a': '3a4cdd72-e553-40ad-838e-3b23037b2010', 'sparrow_b': 'a7c18cef-c5d8-4cf9-95b3-83c166ac8259',
 'hare_a': '09879f48-6719-47d8-9df3-e9f0e9ecf6b8', 'hare_b': '4afd156c-051f-4b43-9064-cf6b673faadb', 'hare_c': '630a20e2-2d73-49ec-8cff-80f212b638c6', 'hare_d': '9ab9aa41-a1b2-4def-84e9-b86de786064a',
 'rabbit_a': '1e15411c-5394-4a9d-a209-76c8ac0c331d', 'rabbit_b': 'ad7d2a9d-ef0d-46f2-895d-7c67bb8e6355', 'rabbit_c': 'd71fcd12-90f6-40c4-b918-0dac0ba3e809',
 'rat_a': '43bb7956-1630-4ef4-928e-f129c5722f20', 'rat_b': '6b8ecf3f-a5c2-4ca4-adbc-1c7280c380d4', 'rat_c': '53f8f372-adc0-4247-bc66-0075e241fc95', 'rat_d': 'e889e7f1-cc0b-4e00-aea1-e289a650dd1c',
 'squirrel_a': '2916f8fe-290a-423b-b6f7-fb975c30d518', 'squirrel_b': 'd02f50ba-af71-4997-860a-ff11e8d1cbcc',
 'vervet': '4106677f-f93a-4144-bd38-e7a682310a61',
}
meta = {}
def get(url, accept='application/vnd.phylopic.v2+json'):
    req = urllib.request.Request(url, headers={'Accept': accept, 'User-Agent': 'holdover-asset-fetch'})
    with urllib.request.urlopen(req, timeout=30) as r: return r.read()
for key, uuid in picks.items():
    im = json.loads(get(f'{API}/images/{uuid}?build=564'))
    L = im['_links']
    vec = L['vectorFile']['href']
    svg = get(vec, accept='image/svg+xml').decode('utf-8', 'replace')
    open(os.path.join(OUT, key + '.svg'), 'w', encoding='utf-8').write(svg)
    meta[key] = {'uuid': uuid, 'license': L['license']['href'], 'contributor': L.get('contributor', {}).get('title'), 'attribution': im.get('attribution'),
                 'taxon': L.get('specificNode', {}).get('title'), 'page': f'https://www.phylopic.org/images/{uuid}', 'vector': vec}
    print(key, len(svg), meta[key]['taxon'], meta[key]['license'].split('/')[-3:-1])
json.dump(meta, open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)

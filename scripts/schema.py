"""Check Schema.org types, property domains and linked object types against an official vocabulary dump."""
import json
import sys
from functools import cache
from html.parser import HTMLParser
from pathlib import Path


class Graph(HTMLParser):
    active = False

    def handle_starttag(self, tag, attrs):
        self.active = tag == 'script' and dict(attrs).get('type') == 'application/ld+json'

    def handle_endtag(self, tag):
        self.active = False

    def handle_data(self, data):
        if self.active:
            self.payload = json.loads(data)['@graph']


vocab = {node['@id']: node for node in json.loads(Path(sys.argv[1]).read_text())['@graph']}


def many(item):
    return item if isinstance(item, list) else [item]


def refs(key, field):
    return {obj['@id'] for obj in many(vocab[key].get(field, []))}


@cache
def parents(name):
    return {name}.union(*(parents(p) for p in refs(name, 'rdfs:subClassOf') if p.startswith('schema:')))


def check(obj, nodes):
    types = parents('schema:' + obj['@type'])
    for prop, values in obj.items():
        if prop.startswith('@'):
            continue
        key = 'schema:' + prop
        assert key in vocab, key
        domain = refs(key, 'schema:domainIncludes')
        assert not domain or types & domain, (page, obj['@type'], prop, domain)
        targets = refs(key, 'schema:rangeIncludes')
        for value in many(values):
            if isinstance(value, dict):
                target = value if '@type' in value else nodes[value['@id']]
                assert not targets or parents('schema:' + target['@type']) & targets, (prop, target['@type'])
                if '@type' in value:
                    check(value, nodes)


pages = [p for p in Path('public').rglob('index.html')
         if '<meta http-equiv="refresh"' not in p.read_text()]
for page in pages:
    doc = Graph()
    doc.feed(page.read_text())
    nodes = {item['@id']: item for item in doc.payload}
    for item in doc.payload:
        check(item, nodes)
print('Verified Schema.org vocabulary on', len(pages), 'pages')

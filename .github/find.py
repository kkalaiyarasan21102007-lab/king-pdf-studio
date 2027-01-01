# uiautomator XML (stdin)-ல் எழுத்து பொருந்தும் முதல் node-ன் நடுப்புள்ளி
import re, sys
for node in re.findall(r'<node [^>]*>', sys.stdin.read()):
    labels = re.findall(r' (?:text|content-desc)="([^"]*)"', node)
    if any(re.fullmatch(sys.argv[1], x, re.I) for x in labels):
        a, b, c, d = map(int, re.findall(r'\d+', re.search(r'bounds="([^"]*)"', node).group(1)))
        print((a + c) // 2, (b + d) // 2)
        break

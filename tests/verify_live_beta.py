"""Verify the public Worker serves the same release, not a cached old HTML shell."""
import re
import time
import urllib.request
from pathlib import Path
marker = re.compile(r'<meta name="pf-build" content="([^"]+)"')
expected = marker.search(Path('index.html').read_text()).group(1)
for attempt in range(8):
    try:
        url = f'https://pen-fight.myuranjathu.workers.dev/?release-check={time.time_ns()}'
        request = urllib.request.Request(url, headers={'Cache-Control':'no-cache','User-Agent':'Pentemon-release-check'})
        with urllib.request.urlopen(request, timeout=10) as response:
            html = response.read().decode()
        actual = marker.search(html)
        if actual and actual.group(1) == expected:
            print(f'Public beta build verified: {expected}')
            break
        print('Public build:', actual.group(1) if actual else 'missing marker', 'expected:', expected)
    except Exception as error:
        print('Verification request failed:', str(error))
    if attempt == 7:
        raise SystemExit('Public beta did not serve the expected release.')
    time.sleep(5)

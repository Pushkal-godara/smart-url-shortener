"""
URL feature extraction for spam classification.
Each function returns a numeric feature derived from the raw URL string.
"""
import re
from urllib.parse import urlparse


SUSPICIOUS_TLDS = {'.tk', '.ml', '.ga', '.cf', '.gq', '.xyz', '.top', '.click', '.link'}
PHISHING_KEYWORDS = ['login', 'verify', 'update', 'secure', 'account', 'banking', 'paypal', 'apple', 'amazon']


def extract(url: str) -> dict:
    parsed = urlparse(url)
    hostname = parsed.hostname or ''
    path = parsed.path or ''

    tld = '.' + hostname.rsplit('.', 1)[-1] if '.' in hostname else ''

    return {
        'url_length': len(url),
        'num_dots': url.count('.'),
        'num_hyphens': url.count('-'),
        'num_at': url.count('@'),
        'num_digits': sum(c.isdigit() for c in hostname),
        'has_ip': int(bool(re.match(r'\d+\.\d+\.\d+\.\d+', hostname))),
        'path_depth': path.count('/'),
        'has_suspicious_tld': int(tld in SUSPICIOUS_TLDS),
        'has_phishing_keyword': int(any(kw in url.lower() for kw in PHISHING_KEYWORDS)),
        'subdomain_count': hostname.count('.'),
        'has_https': int(parsed.scheme == 'https'),
        'query_param_count': len(parsed.query.split('&')) if parsed.query else 0,
    }

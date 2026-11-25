# Security policy

## Supported versions

Security fixes are released for the latest published version only.

## Scope

The package makes no network requests, touches no DOM and evaluates no input. The values it
spells have at most 21 digits before the decimal point; `parseAmountInWords` reads the whole
string it is given, so cap the length of text that comes from other people.

Reports about hangs or quadratic slowdowns and crashes are in scope and welcome.

## Reporting a vulnerability

Please report vulnerabilities privately through GitHub's private vulnerability reporting: open
the **Security** tab of this repository and choose **Report a vulnerability** (direct link:
<https://github.com/belun-app/amount-in-words-ru/security/advisories/new>).

Do not open a public issue for a security problem. An amount that is spelled wrongly is an
ordinary bug: open an issue.

You should get a first reply within 7 days. Once a fix is released, the advisory is published
with credit to the reporter unless you ask otherwise.

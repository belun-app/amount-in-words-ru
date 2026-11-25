# Contributing

Bug reports with a failing input are the most useful contributions. Please say which version
of `amount-in-words-ru` and which browser or Node version was used, and what you expected. Attach a file
only if it may be public. Security problems: see [SECURITY.md](SECURITY.md).

The code is developed together with [belun.app](https://belun.app), and this repository is
exported from that source. An accepted pull request is applied there and comes back here with
the next export; you are credited in the commit and in the changelog. Open an issue first for
anything larger than a small fix.

Before a pull request:

```sh
npm install
npm run lint
npm run typecheck
npm test
npm run build && npm run smoke
```

- No runtime dependencies.
- Files in `src/engine/` are shared with the website; `src/*.ts` is the public API.
- Tests must not depend on elapsed time, or on the host's locale or time zone.

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).

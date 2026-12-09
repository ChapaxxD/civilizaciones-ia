# Contributing to Civitas Lab

Thanks for your interest in improving Civitas Lab.

## Before starting

- Open or comment on an issue to discuss substantial changes before investing time in them.
- Keep pull requests focused. Prefer one feature, fix, or documentation improvement per PR.
- Do not include API keys, access PINs, personal data, private simulation saves, or production credentials.
- Do not add assets, datasets, fonts, or libraries unless their source and license are documented and compatible with this project.

## Development setup

Requirements:
- Node.js 20 or newer
- Python 3 (only for the optional local static server)
- An internet connection to load Three.js from the CDN

Run the automated tests:

```bash
npm test
```

Run the browser demo without API access:

```bash
npm run serve
```

Then open http://localhost:8000.

The demo mode does not require model API keys. The real-AI mode requires server-side environment variables configured in a private deployment environment. Never put provider keys in browser code or commit them to Git.

## Pull request checklist

- [ ] Explain the problem and the intended behavior.
- [ ] Keep the change focused and update documentation where needed.
- [ ] Add or update tests for changes to simulation rules or server-side behavior.
- [ ] Run `npm test` and report the result.
- [ ] Check that no secrets, private data, or unlicensed assets are included.
- [ ] Describe any limitations or follow-up work.

## Project scope

Civitas Lab is an experimental simulation. The simulation engine models inhabitants and world systems; language models make government-level decisions in real-AI mode. Individual inhabitants are not independent LLM agents. Please preserve this distinction in code, documentation, screenshots, and claims about results.

By submitting a contribution, you agree that it may be distributed under the project's license once that license is approved and published. Do not submit material you do not have the right to contribute.

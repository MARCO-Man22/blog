# Blog

Each article is one Markdown file in `articles/`, named `YYYY-MM-DD-short-slug.md`, starting with:

```yaml
---
title: How to make a pipeline safe to run twice
slug: pipeline-safe-to-run-twice
date: 2027-01-08
category: Data engineering   # or AI, Architecture, Automation
tags: [athena, iceberg]
summary: One or two sentences, also shown in the LinkedIn preview.
draft: false
---
```

An article goes live when its date has arrived. One with `draft: true` is never published, but anyone can read it in a public repository, so keep unfinished drafts out of here.

Build it locally with `npm install` and `npm run build`. The site is written to `dist/`.

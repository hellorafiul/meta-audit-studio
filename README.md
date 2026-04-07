# Meta Audit Studio, Netlify Ready

A polished SEO metadata audit tool that runs online via Netlify.

## Features

- Single or bulk URL analysis
- Visual audit dashboard
- Excel export
- Netlify Functions backend
- Drag and deploy friendly project structure

## Checks included

- Title tag
- Meta description
- Canonical URL
- Robots meta
- Open Graph tags
- Twitter Card tags
- JSON LD schema presence
- H1 count
- HTML lang attribute
- Viewport meta tag

## Deploy to Netlify

### Option 1, easiest
1. Unzip the folder.
2. Push it to a GitHub repository.
3. In Netlify, create a new site from Git.
4. Build command: leave blank
5. Publish directory: `.`
6. Functions directory is already set in `netlify.toml`

### Option 2, manual
1. Unzip the folder.
2. Run `npm install`
3. Run `netlify deploy`
4. Then run `netlify deploy --prod`

## Run locally

```bash
npm install
netlify dev
```

Then open the local URL shown by Netlify.

## Notes

- The app analyses up to 25 URLs per run
- Some JavaScript heavy sites may not expose all tags to simple HTTP fetching
- If you want rendered JavaScript support later, swap the function logic to Playwright

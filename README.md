# Mana website

One page for every Mana app. Plain HTML, CSS and JavaScript, with no build step. Open `index.html` to see it.

- `index.html` - all the words and links
- `site.css` - colours, sizes and layout. Colours are at the top.
- `glass.js` - the live 3D glass bars
- `site.js` - offers the right file for Windows or Android first
- `files` - the apps people download
- `img` - app pictures, light and dark

## A new version of an app

1. Put the new file in `files`, with the version in its name.
2. In `index.html`, change the file name, version and size wherever the old ones appear.
3. Put the new SHA-256 code under "Check that a file is genuine". On Windows: `certutil -hashfile "file name" SHA256`

## When a coming app is ready

Replace its "Being made now" line with a download button, and add a row under Downloads.

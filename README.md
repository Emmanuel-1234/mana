# Mana website

One page for every Mana app. Plain HTML, CSS and JavaScript, with no build step. Open `index.html` to see it.

- `index.html` - all the words and links
- `site.css` - colours, sizes and layout. Colours are at the top.
- `glass.js` - the live 3D glass bars
- `site.js` - offers the right file first, and runs the download scene with real progress
- `files` - the apps people download
- `img` - app pictures, light and dark

## A new version of an app

1. Put the new file in `files`, with the version in its name.
2. In `index.html`, change the file name, version and size wherever the old ones appear.
3. Change `data-size` beside each link to the new size in bytes. `data-app` is `share`, `mic` or `slides`, and picks the name and logo of the download scene.
4. Raise the `?v=` numbers if you changed the CSS or JavaScript.
5. Put the new SHA-256 code under "Check that a file is genuine". On Windows: `certutil -hashfile "file name" SHA256`

## When a coming app is ready

Replace its "Being made now" line with a download button, and add a row under Downloads.

## Apps over 100 MB

GitHub refuses files over 100 MB. Mana Slides is kept in parts (`name.part0`, `name.part1`...), and the page joins them, checks the SHA-256 code and saves one file. To split a new version: `split -b 37000000 -d -a 1 file.exe name.exe.part`. Then set `data-parts`, `data-name`, `data-sha` and `data-size` on its two links.

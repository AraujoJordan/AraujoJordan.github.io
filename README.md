# araujojordan.github.io

Portfolio of Jordan L. Araujo Jr., mobile engineer for Android and iOS.

Plain HTML, CSS and JavaScript, no libraries. A small Python script builds one page per language.

## Structure

```
src/page.html   the page, with {{keys}} where the text goes
src/lang/       the text, one file per language
src/404.html    "not found" page, which also forwards Groce invite links
build.py        makes the pages below from src/
en.html, pt.html, ...  one page per language (built)
index.html      sends visitors to their language (built)
404.html        (built)
site.css        styles and the spring curves
site.js         platform switch, phone, language menu, theme
fonts/          Mona Sans and Roboto Flex, with their licences
images/         app icons, website captures, photos and the link preview
groce/          Groce pages: privacy, terms, join and delete account
.well-known/    app links for Groce
CNAME           www.araujojordan.com
.nojekyll       tells GitHub Pages not to run Jekyll
```

## How the switch works

`data-platform` on `<html>` is `android` or `ios`, and the CSS draws everything from it.
`data-type` follows about 100 ms later and changes the typeface and status icons.
The spring values are in `site.css` (`--fast`, `--move`) and in `SPRINGS` in `site.js`. Keep them the same.

## Languages

`/en`, `/zh`, `/hi`, `/es`, `/ar`, `/fr`, `/bn`, `/pt`, `/id` and `/ur`: the ten most spoken languages.
The plain address picks the language chosen in the menu before, or else the first one the device asks for, or else English.

To change a text, edit it in every file in `src/lang/`, then run `python3 build.py`. It stops if a file misses a key.
To add a language, add its file and one line to `LANGUAGES` in `build.py`.
Arabic and Urdu run right to left, so use `inset-inline-start` and friends in the CSS, not `left`.
Link previews are `images/og.jpg` for English and `images/og-xx.jpg` for the rest. They stay JPG because some apps can't show WebP previews.

## Run it locally

```
python3 build.py --serve
```

Then open http://localhost:8080. It answers `/pt` the way GitHub Pages does, which a plain file server doesn't.

## Publish

Run `python3 build.py`, commit the built pages, and push to `master`. GitHub Pages serves the root of that branch.

# araujojordan.github.io

Portfolio of Jordan L. Araujo Jr., mobile engineer for Android and iOS.

Plain HTML, CSS and JavaScript. No build step and no libraries.

## Structure

```
index.html      the whole page
site.css        styles and the spring curves
site.js         platform switch, phone, theme
404.html        "not found" page, which also forwards Groce invite links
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

## Run it locally

```
python3 -m http.server 8080
```

Then open http://localhost:8080.

## Publish

Push to `master`. GitHub Pages serves the root of that branch.

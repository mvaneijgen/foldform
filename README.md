# Foldform

[![Launch Foldform](https://img.shields.io/badge/Launch-Foldform-edb665?style=for-the-badge)](https://foldform.mvaneijgen.nl/)

Make a printable template for a one-piece cardboard box with double-thick walls. Enter the inside dimensions and board thickness to see the folded box, the flat cutting pattern, and how much cardboard you need.

![Foldform showing box dimensions, a folded preview, and a flat cutting template](docs/foldform.jpg)

## Make a box

1. Set the inside length, width, and height in millimetres. Choose a board thickness or enter your own measurement.
2. Check the folded preview and required sheet size. The flat template marks cut lines, fold lines, and glue tabs.
3. Choose **Print template** to select a paper size. Foldform tiles larger templates across sheets. Print at 100% and check the 50 mm scale line before cutting.

## Run locally

The app runs in the browser. Serve the repository from its root with Python 3.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [Foldform on localhost](http://127.0.0.1:8000/).

## Deploy

In GitHub Pages, publish `main` from `/ (root)` and set the custom domain to `foldform.mvaneijgen.nl`. The Cloudflare DNS record is a DNS-only CNAME from `foldform` to `mvaneijgen.github.io`.

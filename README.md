# DOU History

Static site: `index.html`, `style.css`, `app.js`, `data.js`. No server or build tools needed.
Open `index.html` locally, or push these files to a repo and enable GitHub Pages.

## Updating the data
1. In Google Sheets: File > Download > Web page (.html), then unzip.
2. `python3 build_data.py path/to/unzipped_folder`
3. Commit the new `data.js`.

The script reads the Tables, Indiv Records, Team Tour Records and Alts tabs. It depends on
their current column positions, so check the printed counts if the sheet layout changes.

## Not included yet
Pokemon, item, move and team pages (needs team sheets or replays) and true head-to-head
records (needs set-by-set results).

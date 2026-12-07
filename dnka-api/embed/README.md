Banner embed served from dnka.pages.dev/embed/ (main.js, style.css).
Kept here so changes are reviewed in git; tools/rebuild.sh still pulls the
rest of the Pages file set from the live site. Deploy: copy these two files
over /vercel/dep/embed/ after rebuild.sh, before `wrangler pages deploy`.

tools/reg_banners.js renders all three sites with the live embed vs these
files (WORK=<dir with live/ and new/ embed copies>) and compares the banner
HTML and a screenshot of every banner, computer and phone.

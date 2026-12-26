#!/bin/sh
# Rebuilds the sample order used to demonstrate order reading. The order is dated yesterday.
cd "$(dirname "$0")" || exit 1
D=$(date -v-1d "+%-d %B %Y" 2>/dev/null || date -d yesterday "+%-d %B %Y")
cat > /tmp/ccms-order.html <<HTML
<meta charset="utf-8"><style>@page{size:A4;margin:24mm}body{font:12.5pt/1.7 Georgia,serif}p.s{font:bold 11pt sans-serif;color:#a00;border:1px solid #a00;padding:6px 10px;text-align:center}h1{font-size:15pt;text-align:center}.b{break-before:page}</style>
<p class="s">FICTIONAL SAMPLE FOR SOFTWARE DEMONSTRATION. NOT A COURT RECORD.</p>
<h1>Sample order: WP/22051, Harnam Singh and State of M.P.</h1>
<p>Dated: $D</p>
<p>Heard on the question of the demolition notice issued for a house on Khasra 12/6, village Bilaua.</p>
<p>The petitioner states that the land is recorded as abadi land. The respondents seek time to verify the record.</p>
<p>1. The Tehsildar, Dabra shall carry out a fresh demarcation of Khasra 12/6 in the presence of the petitioner within 15 days.</p>
<div class="b"></div><p class="s">FICTIONAL SAMPLE FOR SOFTWARE DEMONSTRATION. NOT A COURT RECORD.</p>
<p>2. The demarcation report and the original record shall be filed by the respondents within a period of four weeks.</p>
<p>3. The Collector, Gwalior shall decide the pending objection of the petitioner by a reasoned order within two months.</p>
<p>The interim protection granted earlier shall continue until the next date.</p>
HTML
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu --no-pdf-header-footer --user-data-dir=/tmp/ccms-chrome --print-to-pdf=sample-court-order.pdf file:///tmp/ccms-order.html 2>/dev/null
rm -rf /tmp/ccms-order.html /tmp/ccms-chrome

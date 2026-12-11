const fs=require('fs');
const out=JSON.parse(fs.readFileSync('data/history/field-glossary/output/chunk-03.json','utf8'));
const idx=[0,14,27,63,103,207,356,438,456,474,488,499,521,596];
for(const i of idx){ console.log(i, JSON.stringify(out.entries[i],null,2)); }

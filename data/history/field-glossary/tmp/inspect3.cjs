const fs=require('fs');
const d=JSON.parse(fs.readFileSync('data/history/field-glossary/input/chunk-03.json','utf8'));
console.log('top keys:',Object.keys(d));
console.log('chunk:',d.chunk,'totalChunks:',d.totalChunks,'fields len:',d.fields.length);
console.log('first:',JSON.stringify(d.fields[0],null,2));
console.log('second:',JSON.stringify(d.fields[1],null,2));

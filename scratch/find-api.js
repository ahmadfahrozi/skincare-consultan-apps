const fs = require('fs');
fetch('https://satudata.pom.go.id/static/js/main.704c952e.js')
  .then(r => r.text())
  .then(js => {
    const urls = [];
    let match;
    const regex = /https:\/\/satudata\.pom\.go\.id[^\"]+/g;
    while ((match = regex.exec(js)) !== null) {
      urls.push(match[0]);
    }
    // Also look for /api
    const regex2 = /\/api\/[^\"]+/g;
    while ((match = regex2.exec(js)) !== null) {
      urls.push(match[0]);
    }
    console.log(Array.from(new Set(urls)).slice(0, 50));
  });

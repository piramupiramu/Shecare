const http = require('http');
const { spawn } = require('child_process');
const path = require('path');

const child = spawn(process.execPath, [path.join(__dirname, 'dist/index.js')], {
  cwd: __dirname,
  stdio: 'inherit'
});

setTimeout(() => {
  http.get('http://localhost:3000/api/health', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
      console.log('HEALTH RESPONSE:', data);

      http.get('http://localhost:3000/api/facilities/nearby?lat=11.0168&lng=76.9558&radius=10', (nRes) => {
        let nData = '';
        nRes.on('data', chunk => nData += chunk);
        nRes.on('end', () => {
          const parsed = JSON.parse(nData);
          console.log('FOUND FACILITIES IN COIMBATORE 10KM:', parsed.count);
          console.log('FIRST FACILITY:', parsed.facilities[0] ? parsed.facilities[0].name : 'none');
          child.kill();
          process.exit(0);
        });
      });
    });
  }).on('error', (e) => {
    console.error('Request error:', e);
    child.kill();
    process.exit(1);
  });
}, 2500);

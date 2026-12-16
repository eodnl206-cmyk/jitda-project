const fs = require('node:fs');
const path = require('node:path');

const projectRoot = path.resolve(__dirname, '..');
const publicDirectory = path.join(projectRoot, 'public');
const functionsDirectory = path.join(projectRoot, 'functions');

fs.mkdirSync(publicDirectory, { recursive: true });
fs.mkdirSync(functionsDirectory, { recursive: true });

for (const fileName of ['index.html', 'style.css', 'app.js', '__preview-bridge.js']) {
  fs.copyFileSync(path.join(projectRoot, fileName), path.join(publicDirectory, fileName));
}

fs.copyFileSync(path.join(projectRoot, 'server.js'), path.join(functionsDirectory, 'server.js'));
console.log('Firebase Hosting files and Functions server are ready.');

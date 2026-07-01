const fs = require('fs');
const path = require('path');

const services = [
  { name: 'course-service', port: 3001 },
  { name: 'enrollment-service', port: 3002 },
  { name: 'billing-service', port: 3003 },
  { name: 'notification-service', port: 3004 },
  { name: 'auth-service', port: 3005 },
];

const basePath = path.join(__dirname, 'services');

if (!fs.existsSync(basePath)) {
  fs.mkdirSync(basePath, { recursive: true });
}

services.forEach(service => {
  const servicePath = path.join(basePath, service.name);
  const srcPath = path.join(servicePath, 'src');
  
  if (!fs.existsSync(srcPath)) {
    fs.mkdirSync(srcPath, { recursive: true });
  }

  // package.json
  const pkg = {
    name: service.name,
    version: "1.0.0",
    main: "src/index.js",
    scripts: {
      start: "node src/index.js"
    },
    dependencies: {
      express: "^4.18.2",
      cors: "^2.8.5",
      pg: "^8.11.3"
    }
  };
  fs.writeFileSync(path.join(servicePath, 'package.json'), JSON.stringify(pkg, null, 2));

  // Dockerfile
  const dockerfile = `FROM node:18-alpine\nWORKDIR /app\nCOPY package*.json ./\nRUN npm install\nCOPY src ./src\nEXPOSE ${service.port}\nCMD ["npm", "start"]\n`;
  fs.writeFileSync(path.join(servicePath, 'Dockerfile'), dockerfile);

  // index.js
  const indexJs = `const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');

const app = express();
const port = process.env.PORT || ${service.port};

app.use(cors());
app.use(express.json());

const pool = new Pool({
  host: process.env.POSTGRES_HOST || 'localhost',
  port: process.env.POSTGRES_PORT || 5432,
  user: process.env.POSTGRES_USER || 'root',
  password: process.env.POSTGRES_PASSWORD || 'supersecretpassword',
  database: process.env.POSTGRES_DB || 'master_db',
});

app.get('/api/${service.name.split('-')[0]}s/health', (req, res) => {
  res.json({ status: 'ok', service: '${service.name}' });
});

app.listen(port, () => {
  console.log(\`${service.name} listening on port \${port}\`);
});
`;
  fs.writeFileSync(path.join(srcPath, 'index.js'), indexJs);
  console.log(`Scaffolded ${service.name}`);
});

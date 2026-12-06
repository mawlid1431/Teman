const os = require('os');
const { execSync } = require('child_process');

function getNetworkIP() {
  const interfaces = os.networkInterfaces();
  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        return iface.address;
      }
    }
  }
  return 'localhost';
}

const networkIP = getNetworkIP();
const port = 3000;

console.log('\n🚀 TEMAN Frontend');
console.log('📱 Network:  http://' + networkIP + ':' + port);
console.log('🖥️  Local:    http://localhost:' + port + '\n');

// Execute Next.js directly
try {
  execSync('next dev --hostname 0.0.0.0 --port 3000', {
    stdio: 'inherit',
    shell: true
  });
} catch (error) {
  process.exit(1);
}

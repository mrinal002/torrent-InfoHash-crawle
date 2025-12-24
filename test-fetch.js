import torrentStream from 'torrent-stream';
import { PUBLIC_TRACKERS } from './src/utils.js';

// Try multiple known active torrents
const TEST_HASHES = [
  'dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c',  // Big Buck Bunny
  '5a8ce26e8a19a877bb2bba64b9c4b19c4c539c0f',  // Sintel
  '3f19b149f53a50e14fc0b79926a391896eabab6f',  // Tears of Steel
];

console.log('Testing metadata fetch with multiple torrents...\n');

for (const hash of TEST_HASHES) {
  console.log(`Testing: ${hash}`);
  
  try {
    const result = await new Promise((resolve, reject) => {
      const magnet = `magnet:?xt=urn:btih:${hash}&tr=` + PUBLIC_TRACKERS.map(t => encodeURIComponent(t)).join('&tr=');
      
      const engine = torrentStream(magnet, {
        trackers: PUBLIC_TRACKERS
      });

      const timer = setTimeout(() => {
        engine.destroy();
        reject(new Error('Timeout'));
      }, 30000);

      engine.on('ready', () => {
        clearTimeout(timer);
        console.log(`✅ SUCCESS: ${engine.torrent.name}`);
        engine.destroy();
        resolve(true);
      });

      engine.on('error', (err) => {
        clearTimeout(timer);
        engine.destroy();
        reject(err);
      });
    });
    
    if (result) process.exit(0);
  } catch (err) {
    console.log(`❌ FAILED: ${err.message}`);
  }
}

console.log('\nAll tests failed - network may be blocked');
process.exit(1);

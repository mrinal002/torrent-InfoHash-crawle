import { TrackerScraper } from './src/tracker-scraper.js';

// Test with known active torrent (Big Buck Bunny)
const HASH = 'dd8255ecdc7ca55fb0bbf81323d87062db1f6d1c';

console.log('Testing tracker scraper...');
console.log('Hash:', HASH, '\n');

const scraper = new TrackerScraper({ timeout: 15000 });

try {
  const stats = await scraper.scrapeTrackers(HASH);
  console.log('Results:');
  console.log('  Seeders:', stats.seeders);
  console.log('  Leechers:', stats.leechers);
  console.log('  Downloads:', stats.downloads);
  console.log('  Trackers:', stats.trackers?.length || 0);
  
  if (stats.trackers) {
    stats.trackers.forEach(t => {
      console.log(`    - ${t.url}: S:${t.seeders} L:${t.leechers}`);
    });
  }
} catch (err) {
  console.log('Error:', err.message);
}

process.exit(0);

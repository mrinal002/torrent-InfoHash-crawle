import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { DHTCrawler } from './src/dht-crawler.js';
import { MetadataFetcher } from './src/metadata-fetcher.js';
import { TrackerScraper } from './src/tracker-scraper.js';
import { Classifier } from './src/classifier.js';
import { formatTorrentInfo } from './src/utils.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const CONFIG = {
  outputFile: path.join(__dirname, 'output', 'torrents.txt'),
  metadataTimeout: 20000,
  trackerTimeout: 7000,
  maxConcurrent: 100, // Aim for 100 parallel fetches
  minSeeders: 10      // Require at least 1 seeder
};

const outputDir = path.dirname(CONFIG.outputFile);
if (!fs.existsSync(outputDir)) {
  fs.mkdirSync(outputDir, { recursive: true });
}

class TorrentCrawler {
  constructor() {
    this.dht = new DHTCrawler();
    this.metadataFetcher = new MetadataFetcher({ timeout: CONFIG.metadataTimeout });
    this.trackerScraper = new TrackerScraper({ timeout: CONFIG.trackerTimeout });
    this.queue = [];
    this.activeWorkers = 0;
    this.active = 0;   // Has seeders
    this.found = 0;    // Got metadata
    this.checked = 0;  // Total checked
    this.peerHints = new Map(); // infoHash -> Set of host:port
  }

  loadExistingHashes() {
    if (!fs.existsSync(CONFIG.outputFile)) return;

    console.log('[Triage] Loading existing hashes...');
    const data = fs.readFileSync(CONFIG.outputFile, 'utf8');
    const lines = data.split('\n');
    let loaded = 0;

    lines.forEach(line => {
      if (!line.trim()) return;
      try {
        const entry = JSON.parse(line);
        if (entry.infoHash) {
          this.dht.seenHashes.add(entry.infoHash);
          loaded++;
        }
      } catch (e) {
        // Skip invalid lines
      }
    });

    console.log(`[Triage] Loaded ${loaded} hashes from history.`);
  }

  async start() {
    console.log('==================================================');
    console.log('  Torrent Crawler - High Success Rate Mode');
    console.log('  Only processing torrents with seeders');
    console.log('==================================================\n');

    this.loadExistingHashes();

    this.dht.on('infohash', (hash, peer, isNew) => {
      if (peer) {
        if (!this.peerHints.has(hash)) this.peerHints.set(hash, new Set());
        this.peerHints.get(hash).add(`${peer.host}:${peer.port}`);
      }

      if (isNew) {
        this.queue.push(hash);
        this.processNext();
      }
    });

    this.dht.on('ready', () => console.log('[Ready] Discovering...\n'));
    this.dht.start();

    setInterval(() => {
      const rate = this.active > 0 ? ((this.found / this.active) * 100).toFixed(0) : 0;
      console.log(`[Stats] Checked: ${this.checked} | Active: ${this.active} | Found: ${this.found} (${rate}% success) | Queue: ${this.queue.length} | Workers: ${this.activeWorkers}`);
    }, 15000);

    process.on('SIGINT', () => this.stop());
  }

  processNext() {
    while (this.activeWorkers < CONFIG.maxConcurrent && this.queue.length > 0) {
      const hash = this.queue.shift();
      this.activeWorkers++;
      this.process(hash).finally(() => {
        this.activeWorkers--;
        this.processNext();
      });
    }
  }

  async process(hash) {
    this.checked++;

    try {
      // STEP 1: Check tracker for seeders FIRST (fast)
      let stats = { seeders: 0, leechers: 0, downloads: 0 };
      try {
        stats = await this.trackerScraper.scrapeTrackers(hash);
      } catch (e) {
        this.peerHints.delete(hash); // Cleanup hints
        return; // No tracker response = skip
      }

      // Skip if no seeders
      if (stats.seeders < CONFIG.minSeeders) {
        this.peerHints.delete(hash); // Cleanup hints
        return;
      }

      // Has seeders! Count as active
      this.active++;
      const peers = Array.from(this.peerHints.get(hash) || []);
      this.peerHints.delete(hash); // Cleanup hints after starting fetch

      console.log(`[Active] ${hash.substring(0, 16)}... (${stats.seeders} seeders, ${peers.length} hints)`);

      // STEP 2: Now fetch metadata (should succeed since has seeders)
      const metadata = await this.metadataFetcher.fetchMetadata(hash, peers);

      if (!metadata) return;

      // STEP 3: Classify content
      const classification = Classifier.classify(metadata);
      const info = { ...metadata, ...stats, ...classification };
      this.found++;

      console.log(`\n[${info.category}] ` + formatTorrentInfo(info) + (info.tags.length ? `\nTags: ${info.tags.join(', ')}` : '') + '\n');
      this.saveToFile(info);
    } catch (e) {
      // Timeout
    }
  }

  saveToFile(info) {
    const line = JSON.stringify({
      infoHash: info.infoHash,
      name: info.name,
      size: info.size,
      seeders: info.seeders,
      leechers: info.leechers,
      files: info.files?.length || 0,
      category: info.category,
      tags: info.tags,
      magnet: info.magnet,
      time: new Date().toISOString()
    }) + '\n';
    fs.appendFileSync(CONFIG.outputFile, line);
  }

  stop() {
    const rate = this.active > 0 ? ((this.found / this.active) * 100).toFixed(0) : 0;
    console.log(`\n[Done] Active: ${this.active} | Found: ${this.found} (${rate}% success)`);
    this.dht.stop();
    process.exit(0);
  }
}

new TorrentCrawler().start();

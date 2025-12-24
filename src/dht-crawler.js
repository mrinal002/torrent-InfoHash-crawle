import DHT from 'bittorrent-dht';
import crypto from 'crypto';
import { EventEmitter } from 'events';

export class DHTCrawler extends EventEmitter {
  constructor() {
    super();
    this.dht = new DHT({
      bootstrap: [
        'router.bittorrent.com:6881',
        'dht.transmissionbt.com:6881',
        'router.utorrent.com:6881',
        'dht.libtorrent.org:25401'
      ]
    });

    this.seenHashes = new Set();
    this.isRunning = false;
    this.soughtNodeID = crypto.randomBytes(20);
    this.samplingMemory = new Map(); // host:port -> lastSampleTime
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;

    this.dht.on('ready', () => {
      console.log('[DHT] Ready');
      this.emit('ready');
      this.startCrawl();
    });

    this.dht.on('announce', (peer, infoHash) => this._handleHash(infoHash, peer));
    this.dht.on('peer', (peer, infoHash) => this._handleHash(infoHash, peer));
    this.dht.on('error', () => { });

    const port = 6881 + Math.floor(Math.random() * 1000);
    this.dht.listen(port, () => console.log('[DHT] Port', port));

    // Rotate sought node ID every 10 seconds for wider discovery
    setInterval(() => {
      if (this.isRunning) {
        this.soughtNodeID = crypto.randomBytes(20);
      }
    }, 10000);

    // Periodic cleanup of sampling memory (every minute)
    setInterval(() => {
      const now = Date.now();
      for (const [key, time] of this.samplingMemory.entries()) {
        if (now - time > 60000) this.samplingMemory.delete(key);
      }
    }, 60000);
  }

  _handleHash(infoHash, peer) {
    const hashHex = Buffer.isBuffer(infoHash) ? infoHash.toString('hex') : infoHash;
    const isNew = !this.seenHashes.has(hashHex);
    if (isNew) {
      this.seenHashes.add(hashHex);
    }
    this.emit('infohash', hashHex, peer, isNew);
  }

  startCrawl() {
    console.log('[DHT] Starting Advanced Discovery (BEP 51 + Target Rotation)...');

    // Core discovery loop
    setInterval(() => {
      if (!this.isRunning) return;

      // 1. Regular lookup for broad discovery
      this.dht.lookup(this.soughtNodeID, () => { });

      // 2. Sample infohashes from random nodes in our routing table
      const nodes = this.dht.nodes.toArray();
      if (nodes.length > 0) {
        let sampledThisRound = 0;
        const now = Date.now();

        // Shuffle nodes briefly to get random ones
        const shuffled = nodes.sort(() => 0.5 - Math.random());

        for (const node of shuffled) {
          if (sampledThisRound >= 5) break;

          const key = `${node.host}:${node.port}`;
          const lastSample = this.samplingMemory.get(key) || 0;

          if (now - lastSample > 30000) { // Only sample same node every 30s
            this._sampleNode(node);
            this.samplingMemory.set(key, now);
            sampledThisRound++;
          }
        }
      }
    }, 1000);

    // Occasional announce to stay visible
    setInterval(() => {
      if (!this.isRunning) return;
      this.dht.announce(crypto.randomBytes(20), 6881, () => { });
    }, 5000);
  }

  _sampleNode(node) {
    if (!this.dht._rpc) return;

    this.dht._rpc.query(node, {
      q: 'sample_infohashes',
      a: {
        id: this.dht.nodeId,
        target: this.soughtNodeID
      }
    }, (err, res) => {
      if (err || !res || !res.r || !res.r.samples) return;

      const samples = res.r.samples;
      let count = 0;

      const peerInfo = { host: node.host || node.address, port: node.port };

      if (Buffer.isBuffer(samples)) {
        // Samples are concatenated 20-byte IDs
        for (let i = 0; i < samples.length; i += 20) {
          const hash = samples.slice(i, i + 20);
          this._handleHash(hash, peerInfo);
          count++;
        }
      } else if (Array.isArray(samples)) {
        samples.forEach(hash => {
          this._handleHash(hash, peerInfo);
          count++;
        });
      }

      if (count > 0) {
        // console.log(`[DHT] Sampled ${count} hashes from ${node.host}:${node.port}`);
      }

      // Also discover nodes from response
      if (res.r.nodes && Buffer.isBuffer(res.r.nodes)) {
        this._parseAndAddNodes(res.r.nodes);
      }
    });
  }

  _parseAndAddNodes(nodesBuf) {
    for (let i = 0; i < nodesBuf.length; i += 26) {
      if (i + 26 > nodesBuf.length) break;
      const id = nodesBuf.slice(i, i + 20);
      const host = `${nodesBuf[i + 20]}.${nodesBuf[i + 21]}.${nodesBuf[i + 22]}.${nodesBuf[i + 23]}`;
      const port = nodesBuf.readUInt16BE(i + 24);
      if (port > 0) {
        this.dht.addNode({ id, host, port });
      }
    }
  }

  stop() {
    this.isRunning = false;
    this.dht.destroy();
    console.log('[DHT] Stopped');
  }
}

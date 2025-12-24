// Public trackers for scraping
export const PUBLIC_TRACKERS = [
  'udp://tracker.opentrackr.org:1337/announce',
  'udp://open.stealth.si:80/announce',
  'udp://tracker.torrent.eu.org:451/announce',
  'udp://tracker.bittor.pw:1337/announce',
  'udp://public.popcorn-tracker.org:6969/announce',
  'udp://tracker.dler.org:6969/announce',
  'udp://exodus.desync.com:6969/announce',
  'udp://open.demonii.com:1337/announce'
];

// Format bytes to human readable
export function formatBytes(bytes) {
  if (bytes === 0) return '0 B';
  const k = 1024;
  const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

// Generate magnet URI from infohash
export function generateMagnet(infoHash, name = '') {
  let magnet = `magnet:?xt=urn:btih:${infoHash}`;
  if (name) {
    magnet += `&dn=${encodeURIComponent(name)}`;
  }
  for (const tracker of PUBLIC_TRACKERS) {
    magnet += `&tr=${encodeURIComponent(tracker)}`;
  }
  return magnet;
}

// Format torrent info for output
export function formatTorrentInfo(info) {
  const lines = [
    '='.repeat(60),
    `InfoHash: ${info.infoHash}`,
    `Name: ${info.name || 'Unknown'}`,
    `Size: ${info.size ? formatBytes(info.size) : 'Unknown'}`,
    `Seeders: ${info.seeders ?? 'N/A'}`,
    `Leechers: ${info.leechers ?? 'N/A'}`,
    `Downloads: ${info.downloads ?? 'N/A'}`,
    `Files: ${info.files?.length || 0}`,
    `Trackers: ${PUBLIC_TRACKERS.length}`,
    `Magnet: ${info.magnet}`,
    '='.repeat(60)
  ];
  
  if (info.files && info.files.length > 0) {
    lines.splice(-1, 0, 'File List:');
    info.files.slice(0, 10).forEach((file, i) => {
      lines.splice(-1, 0, `  ${i + 1}. ${file.name || file.path} (${formatBytes(file.length)})`);
    });
    if (info.files.length > 10) {
      lines.splice(-1, 0, `  ... and ${info.files.length - 10} more files`);
    }
  }
  
  return lines.join('\n');
}

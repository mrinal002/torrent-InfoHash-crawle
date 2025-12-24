export class Classifier {
    static CATEGORIES = {
        VIDEO: ['mkv', 'mp4', 'avi', 'mov', 'wmv', 'mpg', 'mpeg', 'flv', 'webm', 'm4v'],
        AUDIO: ['mp3', 'flac', 'wav', 'm4a', 'aac', 'ogg', 'wma'],
        SOFTWARE: ['exe', 'msi', 'dmg', 'pkg', 'app', 'deb', 'rpm', 'sh', 'bin'],
        ARCHIVE: ['zip', 'rar', '7z', 'iso', 'tar', 'gz', 'bz2'],
        IMAGES: ['jpg', 'jpeg', 'png', 'gif', 'bmp', 'svg', 'webp', 'tiff']
    };

    static classify(metadata) {
        if (!metadata || (!metadata.name && (!metadata.files || metadata.files.length === 0))) {
            return { category: 'UNKNOWN', tags: [] };
        }

        const files = metadata.files || [];
        const name = metadata.name || '';
        const extensionCounts = {};
        const tags = new Set();

        // 1. Analyze file extensions
        files.forEach(file => {
            const parts = file.path.split('.');
            if (parts.length > 1) {
                const ext = parts.pop().toLowerCase();
                extensionCounts[ext] = (extensionCounts[ext] || 0) + (file.length || 0);
            }
        });

        // If no files (single file torrent), check name
        if (files.length === 0 && name.includes('.')) {
            const ext = name.split('.').pop().toLowerCase();
            extensionCounts[ext] = metadata.size || 1;
        }

        // 2. Determine best category
        let bestCategory = 'OTHER';
        let maxWeight = 0;

        for (const [category, extensions] of Object.entries(this.CATEGORIES)) {
            let categoryWeight = 0;
            extensions.forEach(ext => {
                if (extensionCounts[ext]) {
                    categoryWeight += extensionCounts[ext];
                }
            });

            if (categoryWeight > 0 && categoryWeight >= maxWeight) {
                maxWeight = categoryWeight;
                bestCategory = category;
            }
        }

        // 3. Add tags based on name (e.g., resolution, source)
        const nameLower = name.toLowerCase();
        if (nameLower.includes('1080p')) tags.add('1080p');
        if (nameLower.includes('720p')) tags.add('720p');
        if (nameLower.includes('2160p') || nameLower.includes('4k')) tags.add('4K');
        if (nameLower.includes('h264') || nameLower.includes('x264')) tags.add('H.264');
        if (nameLower.includes('h265') || nameLower.includes('x265') || nameLower.includes('hevc')) tags.add('H.265');
        if (nameLower.includes('repack')) tags.add('REPACK');
        if (nameLower.includes('vostfr')) tags.add('VOSTFR');
        if (nameLower.includes('bluray')) tags.add('Bluray');

        return {
            category: bestCategory,
            tags: Array.from(tags)
        };
    }
}

const { addonBuilder, serveHTTP } = require('stremio-addon-sdk');
const axios = require('axios');
const cheerio = require('cheerio');

const manifest = {
    "id": "org.latanime-sdk.stremio",
    "version": "1.0.0",
    "name": "Latanime (SDK)",
    "description": "Stremio addon for Latanime, providing streams from all available hosts.",
    "types": ["series"],
    "catalogs": [
        {
            "type": "series",
            "id": "latanime-latest",
            "name": "Latanime Latest"
        }
    ],
    "resources": ["catalog", "meta", "stream"],
    "idPrefixes": ["latanime-"]
};

const builder = new addonBuilder(manifest);

builder.defineCatalogHandler(async ({type, id, extra}) => {
    let metas = [];
    if (type === 'series' && id === 'latanime-latest') {
        const response = await axios.get('https://latanime.org');
        const $ = cheerio.load(response.data);
        $('article').each((i, el) => {
            const link = $(el).find('a');
            if (link && link.attr('href').includes('/anime/')) {
                const animeId = link.attr('href').split('/').pop();
                const title = $(el).find('h3').text().trim();
                const poster = $(el).find('img').attr('data-src');
                metas.push({
                    id: `latanime-${animeId}`,
                    type: 'series',
                    name: title,
                    poster: poster
                });
            }
        });
    }
    return { metas };
});

builder.defineMetaHandler(async ({type, id}) => {
    let meta = {};
    if (type === 'series') {
        const animeId = id.replace('latanime-', '');
        const response = await axios.get(`https://latanime.org/anime/${animeId}`);
        const $ = cheerio.load(response.data);
        const videos = [];
        $('a[href*="/ver/"]').each((i, el) => {
            const episodeTitle = $(el).text().trim();
            const episodeMatch = episodeTitle.match(/Capitulo (\d+)$/);
            if (episodeMatch) {
                const episodeNumber = parseInt(episodeMatch[1], 10);
                videos.push({
                    season: 1,
                    episode: episodeNumber,
                    title: episodeTitle,
                    id: `${id}:${1}:${episodeNumber}`
                });
            }
        });
        meta = {
            id: id,
            type: 'series',
            name: $('h2').first().text().trim(),
            poster: $('.serieimgficha img').attr('src'),
            videos: videos.reverse()
        };
    }
    return { meta };
});

builder.defineStreamHandler(async ({type, id}) => {
    let streams = [];
    if (type === 'series') {
        const [animeId, season, episode] = id.split(':');
        const animeSlug = animeId.replace('latanime-', '');
        const episodeUrl = `https://latanime.org/ver/${animeSlug}-episodio-${episode}`;
        const response = await axios.get(episodeUrl);
        const $ = cheerio.load(response.data);
        $('a.play-video').each((i, el) => {
            const encodedUrl = $(el).attr('data-player');
            const decodedUrl = Buffer.from(encodedUrl, 'base64').toString('utf-8');
            streams.push({
                name: "Latanime",
                title: $(el).text(),
                url: decodedUrl
            });
        });
    }
    return { streams };
});

module.exports = builder.getInterface();

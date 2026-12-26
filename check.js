// Checks that the info files are correct and that every file they point to exists.
//   node check.js                                   all programs in programs.json
//   node check.js ../WLTimer/website wl-timer       one info file before it is copied here
const fs = require('fs');
const path = require('path');
const FILES = 'https://github.com/babyrave95-byte/widelane-downloads/releases/download/';
const ON_THE_SITE = ['wltimer.webp', 'wltimer-screen.jpg', 'pdfviewer.png', 'pdfpresenter-screen.jpg', 'wlcplayer.png', 'wlctranscoder.png', 'wlcue.png'];
const KINDS = ['heading', 'note', 'list', 'steps', 'table', 'bars', 'downloads', 'image'];
const problems = [];

async function check(folder, key) {
    const wrong = message => problems.push(`${key}: ${message}`);
    let info;
    try { info = JSON.parse(fs.readFileSync(path.join(folder, 'info.json'), 'utf8')); }
    catch (error) { return wrong(error.message); }

    if (!/^[a-z0-9-]+$/.test(key)) wrong('the name of the folder may only have a-z, 0-9 and -');
    for (const field of ['name', 'description', 'intro', 'requirements']) if (typeof info[field] !== 'string') wrong(`"${field}" is missing`);
    if (!info.downloads === !info.products) wrong('use either "downloads" or "products"');
    if (!Array.isArray(info.versions) || !info.versions.length) return wrong('"versions" is missing');
    for (const { version, date, news } of info.versions) {
        if (!/^\d+(\.\d+)*$/.test(version)) wrong(`version "${version}" may only have numbers and dots`);
        if (!/^\d{4}-\d\d-\d\d$/.test(date) || isNaN(Date.parse(date))) wrong(`date "${date}" must look like 2027-01-31`);
        if (!Array.isArray(news)) wrong(`"news" is missing for version ${version}`);
    }

    const images = [info.icon, info.screenshot], downloads = [...(info.downloads || [])];
    for (const product of info.products || []) { images.push(product.icon); downloads.push(...product.downloads); }
    for (const block of [...(info.sections || []).flatMap(section => section.content), ...(info.help || []), ...(info.terms || [])]) {
        if (typeof block === 'string') continue;
        if (!KINDS.some(kind => block[kind])) wrong(`unknown content: ${JSON.stringify(block).slice(0, 80)}`);
        if (block.image) images.push(block.image);
        if (block.downloads) downloads.push(...block.downloads);
    }
    for (const image of images.filter(Boolean)) {
        if (!ON_THE_SITE.includes(image.file) && !fs.existsSync(path.join(folder, image.file))) wrong(`the image ${image.file} is missing`);
    }
    const { version } = info.versions[0];
    await Promise.all(downloads.filter(item => !item.page).map(async item => {
        const address = `${FILES}${item.tag || `${key}-${version}`}/${String(item.file).replace('{version}', version)}`;
        const response = await fetch(address, { method: 'HEAD' }).catch(error => ({ status: error.message }));
        if (!response.ok) return wrong(`cannot be downloaded (${response.status}): ${address}`);
        const bytes = Number(response.headers.get('content-length'));
        const size = bytes < 1e6 ? `${Math.round(bytes / 1e3)} kB` : `${Math.round(bytes / 1e6)} MB`;
        if (item.size !== size) wrong(`${item.file} is ${size}, but the info file says ${item.size}`);
    }));
}

(async () => {
    const [folder, key] = process.argv.slice(2);
    if (folder) await check(folder, key);
    else for (const name of JSON.parse(fs.readFileSync(path.join(__dirname, 'programs.json'), 'utf8'))) await check(path.join(__dirname, 'programs', name), name);
    console.log(problems.length ? problems.join('\n') : 'Everything is correct.');
    process.exitCode = problems.length ? 1 : 0;
})();

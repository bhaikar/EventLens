import sharp from "sharp";

// Entirely synthetic travel posters. Inputs are fixed constants, never paths or uploads.
const scenes = {
  ember: ["Ember valley", "#62295e", "#ff9165", "#ffc592", "#aa3845", "#452047"],
  dawn: ["Morning flight", "#3952a0", "#eca8ca", "#ffdc9b", "#7360a0", "#273567"],
  mint: ["Jade ridge", "#176268", "#70ceba", "#ffebbd", "#298685", "#104057"],
  violet: ["Twilight summit", "#251958", "#896be8", "#ffabbb", "#604492", "#261e52"],
  azure: ["Blue horizon", "#1363aa", "#7fd9fd", "#fff3d5", "#3081af", "#153b63"],
  ochre: ["The last ascent", "#c7484d", "#ffbe6a", "#fff3b5", "#d66838", "#662650"],
} as const;
export type Fixture = keyof typeof scenes;
export const caption = (id: Fixture) => scenes[id][0];

export async function renderFixture(id: Fixture, preview: boolean) {
  const [, sky, glow, light, hill, ink] = scenes[id];
  const i = Object.keys(scenes).indexOf(id);
  const balloons = [0, 1, 2].map(j => {
    const x = 145 + j * 325 + (i * 83 + j * 71) % 190;
    const y = 105 + ((i * 87 + j * 121) % 230);
    const scale = [0.36, 0.63, 1.04][(i + j) % 3];
    return `<g transform="translate(${x} ${y}) scale(${scale})">
      <path fill="${ink}" d="M-20 80h40l-7 40h-26z"/>
      <path fill="url(#b)" d="M-18 90C-40 55-98 18-87-44C-71-139 71-139 87-44C98 18 40 55 18 90Z"/>
      <path fill="${light}" opacity=".77" d="M-9 89C-68-8-57-89 0-110C-31-67-22 26 0 89M10 89C35-7 51-71 0-110C69-76 82 4 10 89"/>
    </g>`;
  }).join("");
  const layers = [0, 1, 2, 3].map(j => {
    const points = Array.from({ length: 81 }, (_, k) => {
      const y = 520 + j * 76 + 82 * Math.sin(i + j * 4 + k / 12) + 28 * Math.cos(k / 3 + j) + 8 * Math.sin(k * 23);
      return k * 15 + "," + Math.round(y);
    }).join(" ");
    return `<polygon points="0,900 ${points} 1200,900" fill="${j > 1 ? ink : hill}" opacity="${0.4 + j * 0.2}"/>`;
  }).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
    <defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${sky}"/><stop offset=".52" stop-color="${glow}"/><stop offset=".84" stop-color="${light}"/></linearGradient>
    <linearGradient id="b"><stop stop-color="${light}"/><stop offset=".32" stop-color="#ff724c"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs>
    <rect width="1200" height="900" fill="url(#sky)"/>
    <circle cx="${i % 2 ? 880 : 320}" cy="452" r="${116 + i * 9}" fill="${light}"/>${balloons}${layers}</svg>`;
  return sharp(Buffer.from(svg)).resize(preview ? 1200 : 400).webp({ quality: preview ? 84 : 76 }).toBuffer();
}

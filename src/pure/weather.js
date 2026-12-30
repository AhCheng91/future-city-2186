export const defaultWeather = 'morning'
export const weather = {
  morning: {
    name: '晴晨', rain: false, density: 0.00165, exposure: .94,
    zenith: '#2266ad', sky: '#4598ec', horizon: '#ffca7f', fog: '#7099b4',
    sun: '#ffbf5d', ambient: '#cae2ff', ground: '#8faabf', deep: '#144369',
    beam: '#ffae41', secondary: '#ffcf77', sunX: -0.036, sunY: 0.164,
    direct: 4.3, fill: 1.45, rays: 1.34, windows: 0.22, neon: 1.2, env: .95,
  },
  dusk: {
    name: '雾霭黄昏', rain: false, density: 0.00385, exposure: .95,
    zenith: '#313046', sky: '#806a77', horizon: '#db956a', fog: '#ad7666',
    sun: '#e4aa7d', ambient: '#b3979d', ground: '#735c64', deep: '#2c2534',
    beam: '#d08f60', secondary: '#d6a675', sunX: 0.032, sunY: 0.116,
    direct: 3.25, fill: 1.22, rays: 1.1, windows: 1.4, neon: 1.3, env: .91,
  },
  rain: {
    name: '霓虹雨夜', rain: true, density: 0.0032, exposure: 1.02,
    zenith: '#0b1321', sky: '#1c2b41', horizon: '#435e78', fog: '#253a52',
    sun: '#82abc5', ambient: '#7397b1', ground: '#354354', deep: '#101c2b',
    beam: '#558eae', secondary: '#adcada', sunX: 0.09, sunY: 0.28,
    direct: 1.55, fill: .88, rays: .53, windows: 2.55, neon: 2, env: .63,
  }
}

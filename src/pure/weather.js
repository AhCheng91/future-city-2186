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
    zenith: '#392575', sky: '#a55b91', horizon: '#ff8e3b', fog: '#c05744',
    sun: '#ff9841', ambient: '#c79bcd', ground: '#925e83', deep: '#341843',
    beam: '#ff8727', secondary: '#ffa944', sunX: 0.032, sunY: 0.116,
    direct: 3.8, fill: 1.25, rays: 1.25, windows: 2.5, neon: 2.6, env: 1.05,
  },
  rain: {
    name: '霓虹雨夜', rain: true, density: 0.0032, exposure: 1.05,
    zenith: '#03081b', sky: '#0e1c4e', horizon: '#405da1', fog: '#102460',
    sun: '#60bbff', ambient: '#749cff', ground: '#643085', deep: '#040e27',
    beam: '#119dff', secondary: '#fa25bf', sunX: 0.09, sunY: 0.28,
    direct: 1.55, fill: 0.85, rays: 0.53, windows: 5.5, neon: 4.1, env: 0.6,
  }
}

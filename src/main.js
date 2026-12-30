import { App } from './app.js'

window.__city = App(new URLSearchParams(location.search).get('capture')==='1')

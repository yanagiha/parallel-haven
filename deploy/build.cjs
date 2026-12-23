// These pages are static. Render the existing JSX without Gatsby 2's
// platform-specific image pipeline or a client-side JavaScript bundle.
const fs = require('node:fs')
const path = require('node:path')
const babel = require('@babel/core')
const React = require('react')
const {renderToStaticMarkup} = require('react-dom/server')
const {Helmet} = require('react-helmet')

process.chdir(__dirname)
const compiled = fs.mkdtempSync('./.compiled-')
const output = 'dist'
fs.mkdirSync(output, {recursive: true})
fs.cpSync('../static', output, {recursive: true})
fs.cpSync('../public/icons', output + '/icons', {recursive: true})
fs.copyFileSync('../public/manifest.webmanifest', output + '/manifest.webmanifest')
fs.copyFileSync('../src/components/layout.css', output + '/layout.css')

// Provide just the Link and site metadata helpers used by these pages.
fs.writeFileSync(compiled + '/site.js', `
const React = require('react')
const {siteMetadata} = require('../../gatsby-config')
exports.Link = ({to, ...props}) => React.createElement('a', {...props, href: to})
exports.graphql = () => null
exports.useStaticQuery = () => ({site: {siteMetadata}})
`)
for (const folder of ['components', 'pages']) {
  fs.mkdirSync(path.join(compiled, folder))
  for (const file of fs.readdirSync('../src/' + folder)) {
    if (!file.endsWith('.js')) continue
    const source = fs.readFileSync(path.join('../src', folder, file), 'utf8')
      .replace(/from ["']gatsby["']/g, 'from "../site"')
      .replace(/import ["'].\/layout\.css["']/, '')
    const {code} = babel.transformSync(source, {
      configFile: false, babelrc: false,
      plugins: [require('@babel/plugin-transform-react-jsx'), require('@babel/plugin-transform-modules-commonjs')]
    })
    fs.writeFileSync(path.join(compiled, folder, file), code)
  }
}
for (const file of fs.readdirSync(compiled + '/pages')) {
  const Page = require(path.resolve(compiled, 'pages', file)).default
  const body = renderToStaticMarkup(React.createElement(Page))
  const head = Helmet.renderStatic()
  const html = `<!doctype html><html ${head.htmlAttributes}><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">${head.title}${head.meta}<link rel="stylesheet" href="/layout.css"><link rel="icon" href="/icons/icon-48x48.png"><link rel="manifest" href="/manifest.webmanifest"></head><body>${body}</body></html>`
  const slug = path.basename(file, '.js')
  const dest = slug === 'index' ? output : path.join(output, slug)
  fs.mkdirSync(dest, {recursive: true})
  fs.writeFileSync(dest + '/index.html', html)
  if (slug === '404') fs.writeFileSync(output + '/404.html', html)
}
fs.rmSync(compiled, {recursive:true})

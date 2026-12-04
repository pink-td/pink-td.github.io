/**
 * Daily Me Blog - Build Script
 * Converts Markdown files from docs/ to static HTML
 */

import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import matter from 'gray-matter';
import MarkdownIt from 'markdown-it';
import anchor from 'markdown-it-anchor';
import { Feed } from 'feed';
import * as shiki from 'shiki';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const PUBLIC_DIR = path.join(ROOT, 'public');
const IMAGES_DIR = path.join(ROOT, 'docs', 'images');
const PUBLIC_IMAGES_DIR = path.join(PUBLIC_DIR, 'images');
const TEMPLATES_DIR = path.join(ROOT, 'src', 'templates');
const STYLES_DIR = path.join(ROOT, 'src', 'styles');
const SCRIPTS_DIR = path.join(ROOT, 'src', 'scripts');

// Supported image extensions
const IMAGE_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.avif', '.ico'];

// Site configuration
const SITE = {
  title: 'Daily Me',
  description: 'Shaomai 的个人博客',
  url: 'https://pink-td.github.io',
  author: 'Shaomai',
  lang: 'zh-CN'
};

// Markdown parser
let md;
let highlighter;

async function initMarkdown() {
  highlighter = await shiki.createHighlighter({
    themes: ['github-light', 'github-dark'],
    langs: ['javascript', 'typescript', 'python', 'bash', 'json', 'markdown', 'css', 'html', 'yaml', 'toml', 'rust', 'go', 'java', 'c', 'cpp']
  });
  
  md = new MarkdownIt({
    html: true,
    linkify: true,
    typographer: true,
    highlight: (code, lang) => {
      const validLang = highlighter.getLoadedLanguages().includes(lang) ? lang : 'text';
      const html = highlighter.codeToHtml(code, {
        lang: validLang,
        themes: { light: 'github-light', dark: 'github-dark' }
      });
      return html;
    }
  }).use(anchor, {
    permalink: anchor.permalink.linkInsideHeader({
      symbol: '#',
      class: 'heading-anchor',
      ariaHidden: true
    })
  });
}

// Format date to friendly string
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('zh-CN', { 
    year: 'numeric', 
    month: 'long', 
    day: 'numeric' 
  });
}

// Utility functions
function ensureDir(dir) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function copyFile(src, dest) {
  ensureDir(path.dirname(dest));
  fs.copyFileSync(src, dest);
}

// Copy all images from docs/images to public/images
function copyImages() {
  const copiedFiles = [];
  
  if (!fs.existsSync(IMAGES_DIR)) {
    return copiedFiles;
  }
  
  ensureDir(PUBLIC_IMAGES_DIR);
  
  function copyRecursive(srcDir, destDir) {
    const entries = fs.readdirSync(srcDir, { withFileTypes: true });
    
    for (const entry of entries) {
      const srcPath = path.join(srcDir, entry.name);
      const destPath = path.join(destDir, entry.name);
      
      if (entry.isDirectory()) {
        ensureDir(destPath);
        copyRecursive(srcPath, destPath);
      } else {
        const ext = path.extname(entry.name).toLowerCase();
        if (IMAGE_EXTENSIONS.includes(ext)) {
          copyFile(srcPath, destPath);
          copiedFiles.push(entry.name);
        }
      }
    }
  }
  
  copyRecursive(IMAGES_DIR, PUBLIC_IMAGES_DIR);
  return copiedFiles;
}

function readTemplate(name) {
  return fs.readFileSync(path.join(TEMPLATES_DIR, name), 'utf-8');
}

function renderTemplate(template, data) {
  let result = template;
  for (const [key, value] of Object.entries(data)) {
    result = result.replace(new RegExp(`{{${key}}}`, 'g'), value);
  }
  return result;
}

// Get all markdown files from docs
function getMarkdownFiles() {
  const files = [];
  const entries = fs.readdirSync(DOCS_DIR, { withFileTypes: true });
  
  for (const entry of entries) {
    if (entry.isFile() && entry.name.endsWith('.md') && entry.name !== 'README.md') {
      const filePath = path.join(DOCS_DIR, entry.name);
      const content = fs.readFileSync(filePath, 'utf-8');
      const { data, content: body } = matter(content);
      
      // Extract excerpt (first paragraph after title)
      const excerpt = body.split('\n\n').find(p => p.trim() && !p.startsWith('#'))?.trim() || '';
      
      files.push({
        path: filePath,
        name: entry.name,
        slug: entry.name.replace('.md', ''),
        frontmatter: data,
        content: body,
        excerpt: excerpt.substring(0, 160)
      });
    }
  }
  
  // Sort by date descending
  return files.sort((a, b) => {
    const dateA = new Date(a.frontmatter.date || 0);
    const dateB = new Date(b.frontmatter.date || 0);
    return dateB - dateA;
  });
}

// Render individual post
function renderPost(post, html, baseTemplate) {
  return renderTemplate(baseTemplate, {
    lang: SITE.lang,
    title: post.frontmatter.title,
    description: post.frontmatter.description || post.excerpt,
    ogType: 'article',
    url: `${SITE.url}/${post.slug}/`,
    content: `<article class="post">
  <header class="post-header">
    <h1 class="post-title">${post.frontmatter.title}</h1>
    <p class="post-meta">${formatDate(post.frontmatter.date)}</p>
  </header>
  <div class="post-content">${html}</div>
</article>`,
    year: new Date().getFullYear()
  });
}

// Render home page (article list)
function renderHome(posts, baseTemplate) {
  const articlesHTML = posts.map(post => `
    <article class="article-item">
      <h2 class="article-title">
        <a href="/${post.slug}/">${post.frontmatter.title}</a>
      </h2>
      <p class="article-meta">${formatDate(post.frontmatter.date)}</p>
      <p class="article-excerpt">${post.excerpt}</p>
    </article>
  `).join('\n');
  
  return renderTemplate(baseTemplate, {
    lang: SITE.lang,
    title: '首页',
    description: SITE.description,
    ogType: 'website',
    url: SITE.url,
    content: `<section class="article-list">${articlesHTML}</section>`,
    year: new Date().getFullYear()
  });
}

// Render archives page
function renderArchives(posts, baseTemplate) {
  const listHTML = posts.map(post => `
    <li class="archives-item">
      <time class="archives-date">${formatDate(post.frontmatter.date)}</time>
      <a href="/${post.slug}/">${post.frontmatter.title}</a>
    </li>
  `).join('\n');
  
  return renderTemplate(baseTemplate, {
    lang: SITE.lang,
    title: '归档',
    description: '所有文章归档',
    ogType: 'website',
    url: `${SITE.url}/archives/`,
    content: `<header class="archives-header">
  <h1 class="archives-title">归档</h1>
  <p class="archives-count">共 ${posts.length} 篇文章</p>
</header>
<ul class="archives-list">${listHTML}</ul>`,
    year: new Date().getFullYear()
  });
}

// Render about page
function renderAbout(baseTemplate) {
  return renderTemplate(baseTemplate, {
    lang: SITE.lang,
    title: '关于',
    description: '关于 Daily Me 博客',
    ogType: 'website',
    url: `${SITE.url}/about/`,
    content: `<div class="about-content">
  <header class="about-header">
    <h1 class="about-title">关于</h1>
  </header>
  <div class="post-content">
    <p>欢迎来到 Daily Me，这是 Shaomai 的个人博客。</p>
    <p>我在这里记录技术学习、项目经验和个人思考。</p>
    <h2>联系方式</h2>
    <ul>
      <li><a href="https://github.com/pink-td" target="_blank" rel="noopener noreferrer">GitHub</a></li>
    </ul>
  </div>
</div>`,
    year: new Date().getFullYear()
  });
}

// Generate RSS feed
function generateRSS(posts) {
  const feed = new Feed({
    title: SITE.title,
    description: SITE.description,
    id: SITE.url,
    link: SITE.url,
    language: SITE.lang,
    author: {
      name: SITE.author,
      link: 'https://github.com/pink-td'
    }
  });
  
  for (const post of posts.slice(0, 10)) {
    const url = `${SITE.url}/${post.slug}/`;
    feed.addItem({
      title: post.frontmatter.title,
      id: url,
      link: url,
      description: post.frontmatter.description || post.excerpt,
      date: new Date(post.frontmatter.date),
      content: md.render(post.content)
    });
  }
  
  return feed.rss2();
}

// Main build function
async function build() {
  console.log('🚀 Building Daily Me Blog...\n');
  
  // Initialize markdown parser
  await initMarkdown();
  
  // Clean public directory
  if (fs.existsSync(PUBLIC_DIR)) {
    fs.rmSync(PUBLIC_DIR, { recursive: true });
  }
  ensureDir(PUBLIC_DIR);
  
  // Read base template
  const baseTemplate = readTemplate('base.html');
  
  // Get all posts
  const posts = getMarkdownFiles();
  console.log(`📝 Found ${posts.length} posts\n`);
  
  // Build individual posts
  for (const post of posts) {
    const html = md.render(post.content);
    const postHTML = renderPost(post, html, baseTemplate);
    const postDir = path.join(PUBLIC_DIR, post.slug);
    ensureDir(postDir);
    fs.writeFileSync(path.join(postDir, 'index.html'), postHTML);
    console.log(`  ✓ ${post.slug}`);
  }
  
  // Build home page
  fs.writeFileSync(path.join(PUBLIC_DIR, 'index.html'), renderHome(posts, baseTemplate));
  console.log('  ✓ index.html');
  
  // Build archives page
  const archivesDir = path.join(PUBLIC_DIR, 'archives');
  ensureDir(archivesDir);
  fs.writeFileSync(path.join(archivesDir, 'index.html'), renderArchives(posts, baseTemplate));
  console.log('  ✓ archives/index.html');
  
  // Build about page
  const aboutDir = path.join(PUBLIC_DIR, 'about');
  ensureDir(aboutDir);
  fs.writeFileSync(path.join(aboutDir, 'index.html'), renderAbout(baseTemplate));
  console.log('  ✓ about/index.html');
  
  // Copy styles
  const stylesDir = path.join(PUBLIC_DIR, 'styles');
  ensureDir(stylesDir);
  copyFile(path.join(STYLES_DIR, 'main.css'), path.join(stylesDir, 'main.css'));
  console.log('  ✓ styles/main.css');
  
  // Copy scripts
  const scriptsDir = path.join(PUBLIC_DIR, 'scripts');
  ensureDir(scriptsDir);
  copyFile(path.join(SCRIPTS_DIR, 'nav.js'), path.join(scriptsDir, 'nav.js'));
  console.log('  ✓ scripts/nav.js');
  
  // Copy images
  const images = copyImages();
  if (images.length > 0) {
    console.log(`  ✓ images/ (${images.length} files)`);
  }
  
  // Generate RSS
  fs.writeFileSync(path.join(PUBLIC_DIR, 'rss.xml'), generateRSS(posts));
  console.log('  ✓ rss.xml');
  
  console.log('\n✅ Build complete!\n');
}

// Run build
build().catch(err => {
  console.error('Build failed:', err);
  process.exit(1);
});
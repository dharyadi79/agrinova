#!/usr/bin/env node

const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');

// Function to run postbuild script
function runPostBuild() {
  const postbuildScript = `
    const fs = require('fs');
    const path = require('path');
    
    if (fs.existsSync('dist/apps')) {
      const files = fs.readdirSync('dist/apps/api/src');
      files.forEach(f => {
        const src = path.join('dist/apps/api/src', f);
        const dest = path.join('dist', f);
        if (fs.lstatSync(src).isDirectory()) {
          fs.cpSync(src, dest, {recursive: true});
        } else {
          fs.copyFileSync(src, dest);
        }
      });
      fs.rmSync('dist/apps', {recursive: true});
      if (fs.existsSync('dist/libs')) fs.rmSync('dist/libs', {recursive: true});
    }
  `;
  
  try {
    eval(postbuildScript);
    console.log('✅ Build output flattened successfully');
  } catch (error) {
    console.error('❌ Error flattening build:', error.message);
  }
}

// Start the NestJS watch process
const nestProcess = spawn('npx', ['nest', 'start', '--watch'], {
  stdio: 'inherit',
  shell: true
});

// Watch for build completion by monitoring the dist directory
let isWatching = false;

function startWatching() {
  if (isWatching) return;
  isWatching = true;
  
  console.log('🔍 Watching for build changes...');
  
  // Check periodically if build has completed
  const checkBuild = setInterval(() => {
    if (fs.existsSync('dist/apps/api/src/main.js')) {
      console.log('🔄 Build completed, flattening output...');
      runPostBuild();
    }
  }, 2000);
  
  // Clean up on process exit
  process.on('SIGINT', () => {
    clearInterval(checkBuild);
    nestProcess.kill('SIGINT');
    process.exit();
  });
  
  process.on('SIGTERM', () => {
    clearInterval(checkBuild);
    nestProcess.kill('SIGTERM');
    process.exit();
  });
}

nestProcess.on('spawn', () => {
  setTimeout(startWatching, 3000); // Start watching after nest starts
});

nestProcess.on('error', (error) => {
  console.error('❌ Error starting NestJS:', error);
  process.exit(1);
});
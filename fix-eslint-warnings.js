const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, 'apps/web');
const extensions = ['.ts', '.tsx'];
const excludeDirs = ['node_modules', '.next', 'dist', 'build', 'gql'];

function walk(dir) {
  const results = [];
  try {
    const list = fs.readdirSync(dir);
    list.forEach(file => {
      const filePath = path.join(dir, file);
      const stat = fs.statSync(filePath);
      if (stat && stat.isDirectory()) {
        if (!excludeDirs.includes(file)) {
          results.push(...walk(filePath));
        }
      } else {
        if (extensions.includes(path.extname(file))) {
          results.push(filePath);
        }
      }
    });
  } catch (error) {
    // Skip directories we can't read
  }
  return results;
}

function removeUnusedImports(content) {
  let changed = false;
  const lines = content.split('\n');
  const newLines = [];

  // Get all code content (excluding imports)
  const codeContent = lines
    .filter(line => !line.trim().startsWith('import '))
    .join('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Check if this is an import line
    if (line.trim().startsWith('import ')) {
      // Extract named imports
      const namedMatch = line.match(/import\s+\{([^}]+)\}\s+from/);
      if (namedMatch) {
        const imports = namedMatch[1]
          .split(',')
          .map(imp => {
            // Handle "X as Y" syntax
            const parts = imp.trim().split(' as ');
            return parts[0].trim();
          });

        // Check which imports are actually used
        const usedImports = imports.filter(imp => {
          // Create regex to find usage of this import
          // Escape special regex characters
          const escapedImp = imp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const regex = new RegExp(`\\b${escapedImp}\\b`);
          return regex.test(codeContent);
        });

        if (usedImports.length === 0) {
          // Remove entire import line
          changed = true;
          continue; // Skip this line
        } else if (usedImports.length < imports.length) {
          // Keep only used imports
          const originalImports = namedMatch[1]
            .split(',')
            .map(imp => imp.trim());

          const keptImports = originalImports.filter(imp => {
            const name = imp.split(' as ')[0].trim();
            return usedImports.includes(name);
          });

          const newLine = line.replace(/\{[^}]+\}/, `{ ${keptImports.join(', ')} }`);
          newLines.push(newLine);
          changed = true;
          continue;
        }
      }
    }

    newLines.push(line);
  }

  return { content: newLines.join('\n'), changed };
}

function fixFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');

  // Only remove unused imports
  const { content: newContent, changed } = removeUnusedImports(content);

  if (changed) {
    // Clean up multiple empty lines
    const cleanedContent = newContent.replace(/\n\n\n+/g, '\n\n');
    return { content: cleanedContent, changed: true };
  }

  return { content, changed: false };
}

const files = walk(rootDir);
let fixedCount = 0;
let errorCount = 0;

console.log(`Processing ${files.length} files...`);

files.forEach(file => {
  try {
    const { content, changed } = fixFile(file);
    if (changed) {
      fs.writeFileSync(file, content, 'utf8');
      const relativePath = path.relative(rootDir, file);
      console.log(`✓ Fixed: ${relativePath}`);
      fixedCount++;
    }
  } catch (error) {
    console.error(`✗ Error processing ${file}:`, error.message);
    errorCount++;
  }
});

console.log(`\n=== Summary ===`);
console.log(`Total files processed: ${files.length}`);
console.log(`Files fixed: ${fixedCount}`);
console.log(`Errors: ${errorCount}`);
console.log(`\nNote: This script only removes unused imports.`);
console.log(`Unescaped entity warnings and other ESLint issues remain.`);


const fs = require('fs');
const path = require('path');

const rootDir = path.join(__dirname, 'apps/web');
const extensions = ['.ts', '.tsx'];
const excludeDirs = ['node_modules', '.next', 'dist', 'build'];

const reactExports = [
    'useQuery', 'useMutation', 'useSubscription', 'useLazyQuery', 'useApolloClient',
    'useReactiveVar', 'useFragment', 'useSuspenseQuery', 'useBackgroundQuery', 'useReadQuery',
    'ApolloProvider', 'ApolloConsumer', 'getApolloContext', 'resetApolloContext'
];

function walk(dir) {
    const results = [];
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
    return results;
}

const files = walk(rootDir);

files.forEach(file => {
    let content = fs.readFileSync(file, 'utf8');
    let changed = false;

    // Regex to find imports from @apollo/client
    // Handles multi-line imports
    const importRegex = /import\s+\{([^}]+)\}\s+from\s+['"]@apollo\/client['"];?/g;

    content = content.replace(importRegex, (match, imports) => {
        const importItems = imports.split(',').map(i => i.trim()).filter(i => i);

        const reactItems = [];
        const coreItems = [];

        importItems.forEach(item => {
            // Handle "useQuery as useApolloQuery"
            const name = item.split(/\s+as\s+/)[0];
            if (reactExports.includes(name)) {
                reactItems.push(item);
            } else {
                coreItems.push(item);
            }
        });

        if (reactItems.length === 0) {
            return match; // No changes needed
        }

        changed = true;
        let newImports = '';

        if (coreItems.length > 0) {
            newImports += `import { ${coreItems.join(', ')} } from '@apollo/client';\n`;
        }
        if (reactItems.length > 0) {
            newImports += `import { ${reactItems.join(', ')} } from '@apollo/client/react';`;
        }

        return newImports;
    });

    // Also handle imports from @apollo/client/react/hooks (incorrect ones I added)
    // Replace @apollo/client/react/hooks with @apollo/client/react
    if (content.includes('@apollo/client/react/hooks')) {
        content = content.replace(/@apollo\/client\/react\/hooks/g, '@apollo/client/react');
        changed = true;
    }

    if (changed) {
        fs.writeFileSync(file, content, 'utf8');
        console.log(`Updated ${file}`);
    }
});

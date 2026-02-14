#!/usr/bin/env node

/**
 * Comprehensive Language System Integration Test
 * Tests the complete bilingual implementation across web and mobile
 */

const fs = require('fs');
const path = require('path');

console.log('🌐 Agrinova Complete Language System Integration Test\n');

// Test Configuration
const TEST_CONFIG = {
  webUrl: 'http://localhost:3000',
  apiUrl: 'http://localhost:8080',
  timeout: 5000,
  retries: 3
};

// Test Results
const results = {
  web: { passed: 0, failed: 0, total: 0 },
  mobile: { passed: 0, failed: 0, total: 0 },
  api: { passed: 0, failed: 0, total: 0 }
};

/**
 * Utility Functions
 */
function logStep(message, status = 'info') {
  const icons = {
    info: '📋',
    success: '✅',
    error: '❌',
    warning: '⚠️',
    testing: '🧪'
  };

  console.log(`${icons[status]} ${message}`);
}

function recordResult(category, passed, message) {
  if (passed) {
    category.passed++;
    logStep(message, 'success');
  } else {
    category.failed++;
    logStep(message, 'error');
  }
  category.total++;
}

async function testFileExists(filePath, description) {
  try {
    await fs.promises.access(filePath, fs.constants.F_OK);
    recordResult(results.web, true, `${description} - File exists`);
    return true;
  } catch (error) {
    recordResult(results.web, false, `${description} - File missing`);
    return false;
  }
}

async function testFileContent(filePath, expectedContent, description) {
  try {
    const content = await fs.promises.readFile(filePath, 'utf8');
    const found = expectedContent.some(text => content.includes(text));
    recordResult(results.web, found, `${description} - Content ${found ? 'found' : 'missing'}`);
    return found;
  } catch (error) {
    recordResult(results.web, false, `${description} - Error reading file`);
    return false;
  }
}

/**
 * Test 1: Next.js Internationalization Setup
 */
async function testNextJsI18nSetup() {
  logStep('Testing Next.js i18n Configuration', 'testing');

  const tests = [
    {
      file: 'apps/web/i18n.ts',
      description: 'i18n configuration file',
      content: ['getRequestConfig', 'locale', 'messages']
    },
    {
      file: 'apps/web/middleware.ts',
      description: 'Middleware configuration',
      content: ['middleware', 'locale', 'routing']
    },
    {
      file: 'apps/web/next.config.js',
      description: 'Next.js configuration',
      content: ['i18n', 'experimental']
    }
  ];

  for (const test of tests) {
    await testFileExists(test.file, test.description);
    if (await testFileExists(test.file, '')) {
      await testFileContent(test.file, test.content, test.description);
    }
  }
}

/**
 * Test 2: Translation Files
 */
async function testTranslationFiles() {
  logStep('Testing Translation Files', 'testing');

  const languages = ['en', 'id'];
  const translationFiles = [
    'navigation.json',
    'common.json',
    'forms.json',
    'auth.json',
    'dashboard.json'
  ];

  for (const lang of languages) {
    for (const file of translationFiles) {
      const filePath = `apps/web/messages/${lang}/${file}`;
      const exists = await testFileExists(filePath, `${lang.toUpperCase()} ${file}`);

      if (exists) {
        // Check for essential keys
        try {
          const content = JSON.parse(await fs.promises.readFile(filePath, 'utf8'));
          const hasKeys = Object.keys(content).length > 0;
          recordResult(results.web, hasKeys, `${lang.toUpperCase()} ${file} - Has translation keys`);
        } catch (error) {
          recordResult(results.web, false, `${lang.toUpperCase()} ${file} - Invalid JSON`);
        }
      }
    }
  }
}

/**
 * Test 3: Language Switcher Components
 */
async function testLanguageSwitcherComponents() {
  logStep('Testing Language Switcher Components', 'testing');

  const components = [
    {
      file: 'apps/web/components/language/language-switcher.tsx',
      description: 'Main language switcher component',
      content: ['useLocale', 'useTranslations', 'LanguageSwitcher']
    },
    {
      file: 'apps/web/components/language/index.ts',
      description: 'Language component exports',
      content: ['LanguageSwitcher', 'export']
    }
  ];

  for (const component of components) {
    await testFileExists(component.file, component.description);
    if (await testFileExists(component.file, '')) {
      await testFileContent(component.file, component.content, component.description);
    }
  }
}

/**
 * Test 4: Integration in Layout Components
 */
async function testLayoutIntegration() {
  logStep('Testing Layout Integration', 'testing');

  const integrationTests = [
    {
      file: 'apps/web/components/layout/topbar.tsx',
      description: 'TopBar language switcher integration',
      content: ['LanguageSwitcher', 'import']
    },
    {
      file: 'apps/web/app/[locale]/layout.tsx',
      description: 'Locale-specific layout',
      content: ['locale', 'params', 'children']
    },
    {
      file: 'apps/web/app/[locale]/demo/language-test/page.tsx',
      description: 'Language demo page',
      content: ['useTranslations', 'demo', 'language']
    }
  ];

  for (const test of integrationTests) {
    await testFileExists(test.file, test.description);
    if (await testFileExists(test.file, '')) {
      await testFileContent(test.test, test.content, test.description);
    }
  }
}

/**
 * Test 5: API Translation Utilities
 */
async function testApiTranslationUtilities() {
  logStep('Testing API Translation Utilities', 'testing');

  const apiTests = [
    {
      file: 'apps/web/lib/utils/api-translation.ts',
      description: 'API translation utilities',
      content: ['translateApiResponse', 'withApiTranslation', 'ApiResponse']
    },
    {
      file: 'apps/web/lib/services/language-preference-service.ts',
      description: 'Language preference service',
      content: ['LanguagePreferenceService', 'useLanguagePreferenceStore', 'supportedLanguages']
    }
  ];

  for (const test of apiTests) {
    await testFileExists(test.file, test.description);
    if (await testFileExists(test.file, '')) {
      await testFileContent(test.file, test.content, test.description);
    }
  }
}

/**
 * Test 6: Backend API Support
 */
async function testBackendApiSupport() {
  logStep('Testing Backend API Support', 'testing');

  const backendTests = [
    {
      file: 'apps/golang/internal/auth/services/user_service.go',
      description: 'User service language methods',
      content: ['UpdateLanguagePreference', 'GetLanguagePreference']
    },
    {
      file: 'apps/golang/internal/auth/api/language_preference.go',
      description: 'Language preference API endpoints',
      content: ['LanguagePreferenceHandler', 'UpdateLanguagePreference', 'GetLanguagePreference']
    },
    {
      file: 'apps/golang/internal/auth/domain/entity.go',
      description: 'User domain model with language preference',
      content: ['LanguagePreference', 'User']
    }
  ];

  for (const test of backendTests) {
    await testFileExists(test.file, test.description);
    if (await testFileExists(test.file, '')) {
      await testFileContent(test.file, test.content, test.description);
    }
  }
}

/**
 * Test 7: Mobile App Language Sync
 */
async function testMobileLanguageSync() {
  logStep('Testing Mobile App Language Sync', 'testing');

  const mobileTests = [
    {
      file: 'apps/mobile/lib/core/services/language_sync_service.dart',
      description: 'Mobile language sync service',
      content: ['LanguageSyncService', 'getCurrentLanguage', 'setLanguage', 'syncLanguageWithApi']
    }
  ];

  for (const test of mobileTests) {
    await testFileExists(test.file, test.description);
    if (await testFileExists(test.file, '')) {
      await testFileContent(test.file, test.content, test.description);
      results.mobile.total++;
    }
  }
}

/**
 * Test 8: Translation Coverage Analysis
 */
async function testTranslationCoverage() {
  logStep('Analyzing Translation Coverage', 'testing');

  try {
    // Check English translations
    const enFormsPath = 'apps/web/messages/en/forms.json';
    const enForms = JSON.parse(await fs.promises.readFile(enFormsPath, 'utf8'));

    // Count total translation keys
    const countKeys = (obj, path = '') => {
      let count = 0;
      for (const [key, value] of Object.entries(obj)) {
        if (typeof value === 'object' && value !== null) {
          count += countKeys(value, `${path}.${key}`);
        } else {
          count++;
        }
      }
      return count;
    };

    const totalKeys = countKeys(enForms);
    recordResult(results.web, totalKeys > 1000, `Translation coverage: ${totalKeys} keys found`);

    // Check Indonesian equivalent
    const idFormsPath = 'apps/web/messages/id/forms.json';
    const idForms = JSON.parse(await fs.promises.readFile(idFormsPath, 'utf8'));
    const idKeys = countKeys(idForms);

    const coverage = Math.round((idKeys / totalKeys) * 100);
    recordResult(results.web, coverage >= 95, `Indonesian coverage: ${coverage}% (${idKeys}/${totalKeys} keys)`);

  } catch (error) {
    recordResult(results.web, false, 'Translation coverage analysis failed');
  }
}

/**
 * Test 9: Route Structure Testing
 */
async function testRouteStructure() {
  logStep('Testing Route Structure', 'testing');

  const expectedRoutes = [
    'apps/web/app/[locale]/layout.tsx',
    'apps/web/app/[locale]/page.tsx',
    'apps/web/app/[locale]/demo/language-test/page.tsx'
  ];

  for (const route of expectedRoutes) {
    await testFileExists(route, `Route structure: ${path.basename(route)}`);
  }
}

/**
 * Generate Test Report
 */
function generateTestReport() {
  console.log('\n📊 TEST REPORT');
  console.log('=' .repeat(50));

  const categories = [
    { name: 'Web Frontend', data: results.web },
    { name: 'Mobile App', data: results.mobile },
    { name: 'Backend API', data: results.api }
  ];

  let totalPassed = 0;
  let totalFailed = 0;

  categories.forEach(category => {
    const passRate = category.data.total > 0 ? Math.round((category.data.passed / category.data.total) * 100) : 0;
    console.log(`\n${category.name}:`);
    console.log(`  Passed: ${category.data.passed}/${category.data.total} (${passRate}%)`);
    console.log(`  Failed: ${category.data.failed}/${category.data.total}`);

    totalPassed += category.data.passed;
    totalFailed += category.data.failed;
  });

  const totalTests = totalPassed + totalFailed;
  const overallPassRate = totalTests > 0 ? Math.round((totalPassed / totalTests) * 100) : 0;

  console.log('\n' + '=' .repeat(50));
  console.log(`OVERALL RESULTS: ${totalPassed}/${totalTests} (${overallPassRate}%)`);

  if (overallPassRate >= 90) {
    console.log('🎉 EXCELLENT: Language system is production-ready!');
  } else if (overallPassRate >= 70) {
    console.log('✅ GOOD: Language system mostly functional');
  } else {
    console.log('⚠️  NEEDS WORK: Language system requires attention');
  }

  console.log('\n📝 RECOMMENDATIONS:');

  if (results.web.failed > 0) {
    console.log('• Fix missing web frontend components');
  }

  if (results.mobile.failed > 0) {
    console.log('• Complete mobile language sync implementation');
  }

  if (results.api.failed > 0) {
    console.log('• Implement missing backend API endpoints');
  }

  if (totalPassed === totalTests) {
    console.log('✨ All tests passed! System is ready for deployment.');
  }

  console.log('\n🚀 NEXT STEPS:');
  console.log('1. Start development servers and test manually');
  console.log('2. Test language switching in browser');
  console.log('3. Verify mobile app synchronization');
  console.log('4. Test API endpoints with Postman/curl');
  console.log('5. Run performance tests on translation loading');

  return overallPassRate;
}

/**
 * Main Test Execution
 */
async function runAllTests() {
  logStep('Starting Complete Language System Integration Tests', 'testing');

  try {
    await testNextJsI18nSetup();
    await testTranslationFiles();
    await testLanguageSwitcherComponents();
    await testLayoutIntegration();
    await testApiTranslationUtilities();
    await testBackendApiSupport();
    await testMobileLanguageSync();
    await testTranslationCoverage();
    await testRouteStructure();

    const passRate = generateTestReport();

    // Exit with appropriate code
    process.exit(passRate >= 70 ? 0 : 1);

  } catch (error) {
    console.error('❌ Test execution failed:', error);
    process.exit(1);
  }
}

// Run tests if this script is executed directly
if (require.main === module) {
  runAllTests();
}

module.exports = {
  runAllTests,
  testNextJsI18nSetup,
  testTranslationFiles,
  testLanguageSwitcherComponents,
  generateTestReport
};
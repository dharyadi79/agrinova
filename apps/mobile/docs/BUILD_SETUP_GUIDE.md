# Agrinova Mobile Build & Deployment Setup Guide

This guide will help you set up the complete build and deployment system for the Agrinova mobile application.

## Table of Contents

1. [Prerequisites](#prerequisites)
2. [Environment Setup](#environment-setup)
3. [Build System Overview](#build-system-overview)
4. [Development Workflow](#development-workflow)
5. [Production Deployment](#production-deployment)
6. [Monitoring & Maintenance](#monitoring--maintenance)

## Prerequisites

### System Requirements

- **Node.js**: 18.x or higher
- **npm**: 9.x or higher
- **Git**: Latest version
- **Python**: 3.8+ (for some native modules)

### Platform-Specific Requirements

#### Android Development
- **Android Studio**: Latest stable version
- **Android SDK**: API level 21+ (Android 5.0)
- **Java JDK**: 17 (bundled with Android Studio)
- **Android SDK Build Tools**: 34.0.0

#### iOS Development (macOS only)
- **Xcode**: Latest stable version
- **iOS SDK**: iOS 13.0+
- **CocoaPods**: Latest version
- **Apple Developer Account**: For device testing and App Store

### Required Tools

```bash
# Install global tools
npm install -g @expo/eas-cli
npm install -g expo-cli

# Verify installations
node --version
npm --version
eas --version
expo --version
```

## Environment Setup

### 1. Clone and Setup Project

```bash
# Clone the repository
git clone <repository-url>
cd agrinova/apps/mobile

# Install dependencies
npm install

# Verify setup
npm run validate:build
```

### 2. Configure Environment Variables

Create environment-specific configuration files:

```bash
# Development
cp .env.example .env.development

# Staging
cp .env.example .env.staging

# Production
cp .env.example .env.production
```

Edit each file with appropriate values:

```bash
# .env.development
API_URL=http://192.168.1.100:3000/api
WEBSOCKET_URL=ws://192.168.1.100:3000
DEBUG_MODE=true
ENABLE_LOGGING=true

# .env.production
API_URL=https://api.agrinova.com/api
WEBSOCKET_URL=wss://api.agrinova.com
DEBUG_MODE=false
ENABLE_LOGGING=false
```

### 3. Android Setup

#### Install Android Studio

1. Download from https://developer.android.com/studio
2. Install Android SDK, Android SDK Platform-Tools
3. Create/update environment variables:

```bash
# Add to ~/.bashrc or ~/.zshrc
export ANDROID_HOME=$HOME/Android/Sdk
export PATH=$PATH:$ANDROID_HOME/emulator
export PATH=$PATH:$ANDROID_HOME/tools
export PATH=$PATH:$ANDROID_HOME/tools/bin
export PATH=$PATH:$ANDROID_HOME/platform-tools
```

#### Setup Android Device

1. Enable Developer Options:
   - Settings → About Phone → Tap "Build Number" 7 times

2. Enable USB Debugging:
   - Settings → Developer Options → USB Debugging

3. Connect device and verify:
   ```bash
   adb devices
   # Should show your device
   ```

#### Generate Signing Keys

**Development/Staging:**
```bash
cd android/app
keytool -genkeypair -v -storetype PKCS12 -keystore agrinova-staging-key.keystore -alias agrinova-staging -keyalg RSA -keysize 2048 -validity 10000
```

**Production:**
```bash
keytool -genkeypair -v -storetype PKCS12 -keystore agrinova-upload-key.keystore -alias agrinova-upload -keyalg RSA -keysize 2048 -validity 10000
```

Update `android/gradle.properties`:
```properties
AGRINOVA_UPLOAD_STORE_FILE=agrinova-upload-key.keystore
AGRINOVA_UPLOAD_KEY_ALIAS=agrinova-upload
AGRINOVA_UPLOAD_STORE_PASSWORD=your_keystore_password
AGRINOVA_UPLOAD_KEY_PASSWORD=your_key_password
```

### 4. iOS Setup (macOS only)

#### Install Xcode

1. Install from Mac App Store
2. Install Command Line Tools:
   ```bash
   sudo xcode-select --install
   ```

#### Install CocoaPods

```bash
sudo gem install cocoapods
pod --version
```

#### Setup iOS Device/Simulator

1. **Physical Device:**
   - Connect via USB
   - Trust computer when prompted
   - Enable Developer Mode in Settings

2. **Simulator:**
   ```bash
   xcrun simctl list devices
   ```

#### Configure Apple Developer Account

1. Sign up at https://developer.apple.com
2. Add team ID to `eas.json`:
   ```json
   {
     "build": {
       "production": {
         "ios": {
           "developmentTeam": "YOUR_TEAM_ID"
         }
       }
     }
   }
   ```

### 5. Expo/EAS Setup

#### Create Expo Account

```bash
# Sign up at https://expo.dev
# Then login
eas login
```

#### Configure Project

```bash
# Initialize EAS
eas build:configure

# Verify configuration
eas build:list
```

## Build System Overview

### Build Scripts Structure

```bash
scripts/
├── build.js              # Main build script
├── deploy.js             # Deployment script
├── device-setup.js       # Device management
├── ota-update.js         # OTA update management
├── test.js               # Testing suite
└── validate.js           # Build validation
```

### Configuration Files

```bash
config/
├── environments.ts       # Environment configurations
├── development.json      # Development settings
├── staging.json          # Staging settings
└── production.json       # Production settings
```

### Build Outputs

```bash
builds/
├── android/             # Android APK/AAB files
│   ├── agrinova-dev-*.apk
│   ├── agrinova-staging-*.apk
│   └── agrinova-prod-*.aab
└── ios/                 # iOS IPA files
    ├── agrinova-dev-*.ipa
    ├── agrinova-staging-*.ipa
    └── agrinova-prod-*.ipa
```

## Development Workflow

### 1. Daily Development

```bash
# Start development server
npm run start:dev

# Run on Android device
npm run android:dev

# Run on iOS device (macOS)
npm run ios:dev

# Run tests
npm run test

# Validate build
npm run validate:build
```

### 2. Code Quality Checks

```bash
# Linting
npm run lint
npm run lint:fix

# Type checking
npm run type-check

# Formatting
npm run format
npm run format:check

# Security audit
npm run test:security
```

### 3. Device Testing

```bash
# Setup device connection
npm run device:setup

# List connected devices
npm run device:list

# Deploy to device
npm run deploy:dev

# Validate installation
npm run validate:installation
```

### 4. Performance Testing

```bash
# Run performance tests
npm run test:performance

# Validate offline capabilities
npm run validate:offline

# Test sync functionality
npm run validate:sync
```

## Production Deployment

### 1. Pre-Deployment Checklist

- [ ] All tests passing
- [ ] Code reviewed and approved
- [ ] Environment variables configured
- [ ] Signing certificates ready
- [ ] Changelog updated
- [ ] Version number incremented

### 2. Build for Production

```bash
# Android Production Build
npm run build:android:prod

# iOS Production Build (macOS)
npm run build:ios:prod

# Validate builds
npm run validate production
```

### 3. Over-The-Air (OTA) Updates

```bash
# Publish OTA update
npm run ota:publish production "Fix critical sync bug"

# Monitor update rollout
npm run ota:list production

# Rollback if needed
npm run ota:rollback production
```

### 4. App Store Deployment

#### Google Play Store (Android)

1. Build AAB file:
   ```bash
   npm run build:android:prod aab
   ```

2. Submit to Play Console:
   ```bash
   eas submit --platform android --profile production
   ```

#### Apple App Store (iOS)

1. Build IPA file:
   ```bash
   npm run build:ios:prod
   ```

2. Submit to App Store:
   ```bash
   eas submit --platform ios --profile production
   ```

### 5. Staged Rollout

```bash
# Start with 10% rollout
npm run ota:publish production "New feature" --rollout 10

# Increase rollout gradually
npm run ota:rollout production --percentage 25
npm run ota:rollout production --percentage 50
npm run ota:rollout production --percentage 100
```

## Monitoring & Maintenance

### 1. Automated CI/CD

The project includes GitHub Actions workflow:

```bash
.github/workflows/build-and-deploy.yml
```

**Triggers:**
- Push to `main` → Production deployment
- Push to `staging` → Staging deployment
- Push to `develop` → Development build
- Pull requests → Run tests

### 2. Build Monitoring

```bash
# Check build status
npm run validate

# Monitor performance
npm run test:performance

# Security audit
npm run test:security
```

### 3. Error Tracking

- **Development**: Console logging enabled
- **Staging**: Limited logging + crash reports
- **Production**: Error tracking only

### 4. Update Monitoring

```bash
# Check OTA update status
npm run ota:monitor production

# View update statistics
eas update:view --branch production
```

### 5. Maintenance Tasks

#### Weekly
- Review build logs
- Check dependency updates
- Monitor app performance
- Review crash reports

#### Monthly
- Update dependencies
- Review security audit
- Clean old build artifacts
- Update documentation

```bash
# Maintenance commands
npm run clean:builds    # Clean old builds
npm audit              # Security audit
npm outdated           # Check updates
```

## Advanced Configuration

### 1. Custom Build Variants

Create custom build configurations:

```bash
# Add to package.json scripts
"build:demo": "EXPO_PUBLIC_ENV=demo node scripts/build.js android"
```

### 2. Multi-Environment Management

Use environment-specific app icons and names:

```javascript
// app.config.js
const env = process.env.EXPO_PUBLIC_ENV;
const configs = {
  development: {
    name: 'Agrinova Dev',
    icon: './assets/icon-dev.png'
  },
  production: {
    name: 'Agrinova',
    icon: './assets/icon.png'
  }
};
```

### 3. Performance Optimization

```javascript
// metro.config.js - Already configured for:
// - Bundle size optimization
// - Asset compression
// - Tree shaking
// - Code splitting
```

### 4. Offline-First Optimizations

- SQLite database bundling
- Asset preloading
- Sync queue management
- Background sync configuration

## FAQ

**Q: How do I build for a specific architecture?**
A: Use platform-specific commands:
```bash
npm run build:android:prod -- --arch arm64-v8a
```

**Q: Can I build both platforms simultaneously?**
A: Yes, but resource intensive:
```bash
npm run build android production & npm run build ios production
```

**Q: How do I debug build failures?**
A: Check logs in the `logs/` directory and use:
```bash
npm run validate:build
```

**Q: How do I update app icons?**
A: Replace files in `assets/` and run:
```bash
npx expo prebuild --clean
```

**Q: How do I handle database migrations?**
A: Use the migration system in `src/services/storage/migrations/`

---

*For troubleshooting specific issues, see [BUILD_TROUBLESHOOTING.md](./BUILD_TROUBLESHOOTING.md)*

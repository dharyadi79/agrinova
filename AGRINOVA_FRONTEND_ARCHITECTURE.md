# Agrinova Frontend Architecture Documentation

## 🏗️ Project Overview

Agrinova is a comprehensive palm oil harvest and gate check management system featuring a modern Next.js web dashboard with enterprise-grade architecture. The frontend is designed as an **online-only** dashboard with real-time capabilities, complementing the **offline-first** Flutter mobile applications.

### Key Specifications
- **Framework**: Next.js 15.5.0 with App Router
- **Language**: TypeScript with strict typing
- **UI Library**: Radix UI + shadcn/ui components  
- **Styling**: Tailwind CSS with custom design system
- **State Management**: React Query + Context API
- **Authentication**: Cookie-based with JWT hybrid support
- **Real-time**: Pure WebSocket implementation
- **Performance**: Turbopack bundler + optimizations

---

## 📁 Project Structure Analysis

### Directory Organization

```
apps/web/
├── app/                          # Next.js App Router (13+)
│   ├── dashboard/               # Role-based dashboard routes
│   │   ├── super-admin/        # Super admin management
│   │   ├── company-admin/      # Company administration  
│   │   ├── area-manager/       # Multi-company oversight
│   │   ├── manager/            # Estate management
│   │   ├── asisten/            # Harvest approval workflow
│   │   ├── mandor/             # Harvest input management
│   │   └── satpam/             # Gate check operations
│   ├── auth-test/              # Authentication testing
│   ├── change-password/        # Password management
│   ├── login/                  # Authentication entry
│   ├── layout.tsx              # Root layout with providers
│   ├── providers.tsx           # Global context providers
│   └── globals.css             # Global styles + CSS variables
├── components/                  # Reusable UI components
│   ├── ui/                     # shadcn/ui base components (40+ components)
│   ├── auth/                   # Authentication components
│   ├── dashboard/              # Dashboard-specific components
│   ├── animations/             # Motion & visual effects
│   └── providers/              # Context providers
├── lib/                        # Core library functions
│   ├── api/                    # API client implementations
│   ├── auth/                   # Authentication services
│   ├── socket/                 # WebSocket implementations  
│   ├── services/               # Business logic services
│   ├── config/                 # Configuration management
│   └── utils/                  # Utility functions
├── hooks/                      # Custom React hooks
├── types/                      # TypeScript type definitions
├── public/                     # Static assets
└── middleware.ts               # Next.js middleware
```

### Architecture Principles

1. **Separation of Concerns**: Clear separation between UI, business logic, and data access
2. **Role-Based Architecture**: Dashboard routes organized by user roles
3. **Component Composition**: Reusable components with prop-based customization
4. **Type Safety**: Comprehensive TypeScript integration
5. **Performance First**: Optimized for production with Turbopack

---

## 🔐 Authentication System Architecture

### Unified Authentication Flow

The Agrinova frontend implements a sophisticated **Cookie-JWT Hybrid Authentication** system with automatic platform detection:

```typescript
// Single Login Endpoint with Platform Detection
POST /api/v1/auth/login

// Platform Detection Logic:
1. x-platform header (HIGH confidence) → WEB, ANDROID, IOS  
2. Device fields (HIGH confidence) → deviceId + deviceFingerprint = Mobile
3. User-Agent analysis (MEDIUM confidence) → Browser vs Flutter detection
4. Request context fallback → Default to WEB
```

### Web Authentication Implementation

**Core Components:**
- **AuthProvider** (`lib/auth/auth-provider.tsx`): Global authentication context
- **CookieAuthService** (`lib/auth/cookie-auth-service.ts`): Cookie-based auth logic
- **CookieClient** (`lib/api/cookie-client.ts`): HTTP client with cookie handling
- **PermissionManager** (`lib/auth/permissions.ts`): Role-based access control

**Security Features:**
```typescript
// Multi-layer Security Architecture
Layer 1: HttpOnly Secure Cookies (XSS Protection)
Layer 2: CSRF Token Protection  
Layer 3: Session Expiration Management (15 min)
Layer 4: Auto-refresh Pattern (proactive refresh)
Layer 5: Secure Storage (Memory + sessionStorage)
Layer 6: Cookie-JWT Extraction for API calls
```

**Session Management:**
- **Short-lived tokens**: 15-minute session expiry
- **Proactive refresh**: Auto-refresh at 13 minutes
- **Transparent UX**: Background token management
- **Environment-based**: Production vs development security modes

### Role-Based Access Control (RBAC)

**User Roles & Permissions:**
```typescript
// 7 Primary Roles with Hierarchical Access
super_admin     → Full system access across companies
company_admin   → Company data management (estates, users)  
area_manager    → Multi-company oversight & reporting
manager         → Multi-estate management within company
asisten         → Multi-division harvest approval workflow
mandor          → Harvest data input & team management
satpam          → Gate check operations & vehicle logging
```

**Permission System:**
- **Granular Permissions**: 30+ specific permissions (HARVEST_CREATE, APPROVAL_APPROVE, etc.)
- **Route Protection**: Automatic route access based on role permissions
- **Component-level**: Conditional rendering based on user permissions
- **Multi-Assignment Support**: Manager → multiple estates, Asisten → multiple divisions

---

## 🎨 UI/UX Design System

### Component Architecture

**shadcn/ui Foundation:**
- **40+ Base Components**: Built on Radix UI primitives
- **Tailwind Integration**: Utility-first styling with CSS variables
- **Dark Mode Support**: System-aware theme switching
- **Accessibility First**: WCAG 2.1 AA compliance

**Design Tokens:**
```typescript
// CSS Custom Properties for Theming
:root {
  --background: 0 0% 100%;           // White background
  --foreground: 222.2 84% 4.9%;      // Near black text
  --primary: 142.1 76.2% 36.3%;      // Emerald brand color
  --destructive: 0 84.2% 60.2%;      // Error states
  --muted: 210 40% 98%;              // Subtle backgrounds
  --radius: 0.75rem;                 // Border radius scale
}
```

**Component Hierarchy:**
```
1. Base UI Components (shadcn/ui)
   ├── Form controls (Input, Button, Select)
   ├── Layout (Card, Sheet, Dialog)
   ├── Data display (Table, Badge, Avatar)
   └── Navigation (Tabs, MenuBar, Breadcrumb)

2. Business Components (components/dashboard)
   ├── Role-specific dashboards
   ├── Data management forms
   ├── Real-time status indicators
   └── Analytics & reporting views

3. Composite Features (app/dashboard)
   ├── Full page implementations
   ├── Route-specific layouts
   └── Integration orchestration
```

### Responsive Design Strategy

**Mobile-First Approach:**
- **Breakpoints**: sm(640px), md(768px), lg(1024px), xl(1280px), 2xl(1400px)
- **Grid System**: Tailwind's responsive grid with custom spacing
- **Typography Scale**: Fluid typography with clamp() functions
- **Touch Targets**: 44px minimum for interactive elements

**Performance Optimizations:**
- **Dynamic Imports**: Code splitting for dashboard routes
- **Image Optimization**: Next.js Image component with WebP/AVIF
- **Font Loading**: Google Fonts with display:swap
- **CSS Optimization**: Tailwind purging + compression

---

## 🚀 State Management & Data Flow

### React Query Integration

**Global Query Configuration:**
```typescript
// Optimized Query Client Setup
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60 * 1000,        // 1 minute cache
      gcTime: 5 * 60 * 1000,       // 5 minute garbage collection
      retry: 3,                     // 3 retry attempts
      retryDelay: exponential,      // Exponential backoff
      refetchOnWindowFocus: false   // Prevent excessive refetches
    }
  }
});
```

**Data Fetching Patterns:**
1. **Server State**: React Query for API data caching
2. **Client State**: React Context for authentication/UI state  
3. **Real-time Data**: WebSocket provider for live updates
4. **Form State**: React Hook Form with Zod validation

### Pure WebSocket Architecture

**Enhanced WebSocket Implementation:**
```typescript
// Production-Ready WebSocket Features
class EnhancedWebSocket {
  // Connection Management
  - Smart reconnection with exponential backoff
  - Connection quality monitoring
  - Health checks & heartbeat system
  
  // Data Management  
  - Event caching for consistency
  - Missed event recovery
  - Role-based channel subscriptions
  
  // Performance Features
  - Message throttling & batching
  - Memory-efficient cleanup
  - Connection pooling simulation
}
```

**Real-time Channel Architecture:**
```typescript
// Role-Based WebSocket Channels
'super_admin'    → ['WEB_DASHBOARD', 'SUPER_ADMIN', 'SYSTEM_MONITORING']
'company_admin'  → ['WEB_DASHBOARD', 'COMPANY_ADMIN', 'COMPANY_MANAGEMENT']  
'area_manager'   → ['WEB_DASHBOARD', 'AREA_MANAGER', 'MULTI_COMPANY']
'manager'        → ['WEB_DASHBOARD', 'MANAGER', 'ESTATE_MANAGEMENT'] 
'asisten'        → ['WEB_DASHBOARD', 'ASISTEN', 'APPROVAL_WORKFLOW']
'mandor'         → ['WEB_DASHBOARD', 'MOBILE_DASHBOARD', 'MANDOR']
'satpam'         → ['WEB_DASHBOARD', 'SATPAM', 'GATE_CHECK']
```

### Context Architecture

**Provider Hierarchy:**
```tsx
<ThemeProvider>           // Dark/light mode management
  <QueryClientProvider>   // React Query setup  
    <AuthProvider>        // Authentication context
      <PureWebSocketProvider>  // Real-time data
        <NotificationProvider> // Toast notifications
          {children}
        </NotificationProvider>
      </PureWebSocketProvider>
    </AuthProvider>
  </QueryClientProvider>
</ThemeProvider>
```

---

## 🔌 API Integration Patterns

### Cookie-Based API Client

**Core Implementation:**
```typescript
// Enhanced Axios Configuration
class CookieApiClient {
  constructor() {
    this.axiosInstance = axios.create({
      baseURL: API_BASE_URL,
      timeout: 15000,
      withCredentials: true,      // Critical: Send cookies
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      }
    });
  }
}
```

**Request/Response Flow:**
1. **Request Interceptor**: Add platform headers, device ID, cookie debugging
2. **Response Interceptor**: Handle 401 refresh, error normalization
3. **Error Handling**: Network error recovery, status-specific messages
4. **Session Management**: Auto-refresh on 401, logout on refresh failure

**API Service Pattern:**
```typescript
// Service Layer Architecture
lib/api/
├── cookie-client.ts          // Base HTTP client
├── company-api.ts           // Company management endpoints
├── employee-api.ts          // Employee management endpoints  
├── user-management-api.ts   // User CRUD operations
├── estate-api.ts           // Estate & hierarchy endpoints
└── approval-api.ts         // Harvest approval workflow
```

### Error Handling Strategy

**Comprehensive Error Management:**
```typescript
// Multi-level Error Handling
1. Network Level: Connection failures, timeouts
2. HTTP Level: Status code specific messages (401, 403, 404, 500)
3. Business Level: Validation errors, business rule violations  
4. UI Level: Toast notifications, form field errors
5. Global Level: Error boundaries for component crashes
```

**User-Friendly Error Messages:**
- Indonesian language error messages
- Context-aware error suggestions
- Retry mechanisms for transient errors
- Graceful degradation for offline scenarios

---

## 🛣️ Routing & Navigation

### Next.js App Router Implementation

**File-Based Routing Structure:**
```
app/dashboard/
├── [role]/                   # Dynamic role-based routing
│   ├── page.tsx             # Role dashboard
│   ├── layout.tsx           # Role-specific layout
│   └── [feature]/           # Feature-specific routes
│       ├── page.tsx         # Feature page
│       └── components/      # Feature components
```

**Route Protection & Middleware:**
```typescript
// Middleware-Based Protection (middleware.ts)
export function middleware(request: NextRequest) {
  // Handle /dashboard backward compatibility
  if (pathname === '/dashboard') {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  
  // Allow dashboard sub-routes (client-side auth)
  return NextResponse.next();
}
```

**Client-Side Route Protection:**
```typescript
// ProtectedRoute Component Pattern
<ProtectedRoute 
  requiredPermissions={['HARVEST_VIEW']}
  requiredRole="asisten"
  fallback="/login"
>
  <AsistenDashboard />
</ProtectedRoute>
```

### Optimized Role-Based Navigation

**Direct Dashboard Routing:**
```typescript
// Eliminated Double Redirects for Performance
Login Success → PermissionManager.getRoleBasedRedirectPath(user) → Direct Dashboard

// Role-Specific Paths
const roleBasedPaths: Record<UserRole, string> = {
  'super_admin': '/dashboard/super-admin',
  'company_admin': '/dashboard/company-admin', 
  'area_manager': '/dashboard/area-manager',
  'manager': '/dashboard/manager',
  'asisten': '/dashboard/asisten',
  'mandor': '/dashboard/mandor',
  'satpam': '/dashboard/satpam'
};
```

**Performance Benefits:**
- **50% fewer redirects** compared to generic dashboard route
- **Single loading state** instead of double loading
- **Better SEO** with role-specific URLs
- **Backward compatibility** maintained

---

## ⚡ Performance Optimizations

### Build Configuration (Next.js 15.5)

**Turbopack Integration:**
```typescript
// next.config.js Optimizations
const nextConfig = {
  // Turbopack (Next.js 15+)
  turbopack: {
    rules: { '*.svg': ['@svgr/webpack'] },
    resolveAlias: { '@': './' }
  },
  
  // Performance Features
  experimental: { optimizeCss: true },
  compress: true,
  generateEtags: true,
  
  // Bundle Optimization
  modularizeImports: {
    'lucide-react': {
      transform: 'lucide-react/dist/esm/icons/{{ kebabCase member }}',
      preventFullImport: true
    }
  }
};
```

**Development Optimizations:**
- **Turbo Mode**: `next dev --turbo` for faster development
- **Incremental TypeScript**: Faster type checking
- **Hot Module Replacement**: Component-level updates
- **Bundle Analysis**: Webpack bundle analyzer integration

### Runtime Performance

**Code Splitting Strategy:**
```typescript
// Route-Based Code Splitting (Automatic)
app/dashboard/super-admin/    → super-admin.chunk.js
app/dashboard/company-admin/  → company-admin.chunk.js  
app/dashboard/asisten/        → asisten.chunk.js

// Component-Based Splitting (Manual)
const HeavyComponent = dynamic(() => import('./HeavyComponent'), {
  loading: () => <Skeleton />,
  ssr: false
});
```

**Caching Strategy:**
- **React Query**: API response caching (1-5 minutes)
- **Next.js Image**: Automatic image optimization + caching
- **Browser Caching**: Static assets with cache headers
- **WebSocket Caching**: Event data consistency management

**Memory Management:**
- **Component Cleanup**: useEffect cleanup functions
- **Event Listener Removal**: WebSocket & DOM event cleanup
- **Query Invalidation**: Automatic garbage collection
- **Large List Virtualization**: Table virtualization for 1000+ rows

---

## 🔒 Security Implementation

### Frontend Security Measures

**Authentication Security:**
```typescript
// Multi-Layer Security Architecture
1. HttpOnly Cookies         → XSS Protection
2. SameSite=Strict          → CSRF Protection  
3. Secure Flag (HTTPS)      → Transport Security
4. Short Expiry (15 min)    → Session Security
5. Auto-refresh Pattern     → UX + Security Balance
6. Environment-based Storage → Production vs Development
```

**Input Validation & Sanitization:**
```typescript
// Form Validation with Zod
const loginSchema = z.object({
  email: z.string().email('Email tidak valid'),
  password: z.string().min(6, 'Password minimal 6 karakter'),
  rememberMe: z.boolean().optional()
});

// XSS Prevention
- All user inputs validated with Zod schemas
- HTML escaping in React (automatic)
- Content Security Policy headers
- Dangerous HTML injection prevention
```

**Permission-Based Security:**
```typescript
// Component-Level Security
{PermissionManager.hasPermission(user, 'HARVEST_DELETE') && (
  <DeleteButton onDelete={handleDelete} />
)}

// Route-Level Security  
const canAccess = PermissionManager.canAccessRoute(user, '/dashboard/super-admin');
if (!canAccess) return <Unauthorized />;
```

### Headers & CSP Configuration

**Security Headers (next.config.js):**
```typescript
async headers() {
  return [{
    source: '/(.*)',
    headers: [
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), microphone=()' }
    ]
  }];
}
```

---

## 🧪 Testing Strategy

### Component Testing

**Testing Tools:**
- **Jest**: Unit testing framework
- **React Testing Library**: Component testing utilities
- **Storybook**: Component development & testing
- **TypeScript**: Compile-time error checking

**Testing Patterns:**
```typescript
// Example Component Test
describe('LoginForm', () => {
  test('submits form with valid credentials', async () => {
    render(<LoginForm onSubmit={mockSubmit} />);
    
    await userEvent.type(screen.getByRole('textbox', { name: /email/i }), 'user@test.com');
    await userEvent.type(screen.getByLabelText(/password/i), 'password123');
    await userEvent.click(screen.getByRole('button', { name: /masuk/i }));
    
    expect(mockSubmit).toHaveBeenCalledWith({
      email: 'user@test.com',
      password: 'password123',
      rememberMe: false
    });
  });
});
```

### Integration Testing

**API Testing:**
- **Mock Service Worker**: API endpoint mocking
- **Cookie Testing**: Authentication flow testing  
- **WebSocket Testing**: Real-time functionality testing
- **Permission Testing**: Role-based access testing

### E2E Testing Strategy

**Testing Scenarios:**
1. **Authentication Flow**: Login, logout, session management
2. **Role-Based Access**: Dashboard access by role
3. **CRUD Operations**: Create, read, update, delete workflows
4. **Real-time Features**: WebSocket data updates
5. **Form Validation**: Input validation & error handling

---

## 📊 Monitoring & Analytics

### Performance Monitoring

**Client-Side Metrics:**
```typescript
// Web Vitals Tracking
import { getCLS, getFID, getFCP, getLCP, getTTFB } from 'web-vitals';

// Core Web Vitals
getCLS(console.log);  // Cumulative Layout Shift
getFID(console.log);  // First Input Delay  
getFCP(console.log);  // First Contentful Paint
getLCP(console.log);  // Largest Contentful Paint
getTTFB(console.log); // Time to First Byte
```

**Application Metrics:**
- **API Response Times**: Request/response timing
- **Error Rates**: Client-side error tracking
- **User Sessions**: Session duration & page views
- **WebSocket Health**: Connection quality & uptime

### Error Monitoring

**Error Boundaries:**
```typescript
// Global Error Boundary
class AppErrorBoundary extends Component {
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  
  componentDidCatch(error, errorInfo) {
    console.error('App Error:', error, errorInfo);
    // Send to monitoring service
  }
}
```

**Console Debugging:**
- **Structured Logging**: Consistent log formatting
- **Debug Levels**: Info, warn, error categorization
- **API Call Tracing**: Request/response logging
- **Authentication Debugging**: Auth flow tracing

---

## 🔄 Development Workflow

### Local Development Setup

**Environment Configuration:**
```bash
# Development Commands
npm run dev          # Start dev server with Turbo
npm run build        # Production build
npm run type-check   # TypeScript checking
npm run lint         # ESLint checking  
npm run test         # Jest testing
```

**Environment Variables:**
```typescript
// Development vs Production Configuration
NEXT_PUBLIC_API_URL=http://localhost:3001    # API endpoint
NEXT_PUBLIC_USE_SECURE_STORAGE=false        # Storage mode
NEXT_PUBLIC_TOKEN_EXPIRY_MINUTES=15         # Session length
NODE_ENV=development                         # Environment mode
```

### Code Quality Standards

**TypeScript Configuration:**
- **Strict Mode**: Disabled for gradual adoption
- **Path Aliases**: `@/` for clean imports
- **Incremental Compilation**: Faster development builds
- **Next.js Plugin**: App Router type support

**ESLint & Prettier:**
- **Next.js ESLint**: Built-in rules
- **TypeScript ESLint**: TypeScript-specific rules
- **Prettier Integration**: Code formatting
- **Tailwind Sorting**: Class name organization

### Deployment Strategy

**Production Build:**
```typescript
// Optimized Production Configuration  
- Turbopack bundling for faster builds
- Tree shaking for smaller bundles
- Image optimization with WebP/AVIF
- Gzip/Brotli compression
- Static asset caching
- Bundle analysis for size monitoring
```

**Environment-Specific Builds:**
- **Development**: Fast builds, debugging enabled
- **Staging**: Production-like with debugging
- **Production**: Fully optimized, security headers

---

## 🚀 Future Enhancements

### Planned Improvements

**Performance Optimizations:**
- **React Server Components**: Gradual migration
- **Edge Functions**: API route optimization
- **CDN Integration**: Static asset distribution
- **Service Worker**: Offline capability for critical features

**Feature Enhancements:**
- **Progressive Web App**: PWA capabilities
- **Multi-language Support**: i18n implementation  
- **Advanced Analytics**: Custom dashboard metrics
- **Real-time Collaboration**: Multi-user editing

**Developer Experience:**
- **Storybook Integration**: Component documentation
- **E2E Testing**: Playwright test suite
- **Performance Budget**: Bundle size monitoring
- **Accessibility Testing**: A11y automation

### Scalability Considerations

**Architecture Evolution:**
- **Micro-frontends**: Module federation for team scaling
- **Component Library**: Shared design system package
- **Monorepo Optimization**: Improved build caching
- **API Gateway**: Backend service orchestration

---

## 📚 Key Files Reference

### Critical Files for Understanding

**Authentication System:**
- `/lib/auth/auth-provider.tsx` - Global authentication context
- `/lib/auth/cookie-auth-service.ts` - Cookie-based authentication
- `/lib/api/cookie-client.ts` - HTTP client with cookie handling
- `/lib/auth/permissions.ts` - Role-based access control

**UI/UX System:**  
- `/components/ui/` - shadcn/ui base components (40+ files)
- `/tailwind.config.js` - Design system configuration
- `/app/globals.css` - CSS variables and global styles
- `/components/auth/login-form.tsx` - Main authentication form

**Real-time System:**
- `/lib/socket/pure-websocket-provider.tsx` - WebSocket implementation
- `/app/providers.tsx` - Global context orchestration

**Configuration:**
- `/next.config.js` - Next.js + Turbopack configuration
- `/middleware.ts` - Route protection middleware
- `/tsconfig.json` - TypeScript configuration

**Role-Based Dashboards:**
- `/app/dashboard/[role]/page.tsx` - Role-specific dashboard pages
- `/components/dashboard/` - Dashboard-specific components

---

## 📖 Development Guidelines

### Component Development Best Practices

1. **Type Safety**: Always use TypeScript interfaces for props
2. **Accessibility**: Include ARIA labels and keyboard navigation
3. **Performance**: Use React.memo for expensive components
4. **Error Handling**: Implement error boundaries for complex components
5. **Testing**: Write tests for critical user flows

### API Integration Guidelines

1. **Error Handling**: Implement comprehensive error handling for all API calls
2. **Loading States**: Provide loading indicators for async operations  
3. **Caching**: Use React Query for API response caching
4. **Type Safety**: Define TypeScript interfaces for API responses
5. **Security**: Validate all inputs before sending to API

### Security Best Practices

1. **Input Validation**: Validate all user inputs with Zod schemas
2. **Permission Checks**: Verify permissions before rendering sensitive components
3. **Cookie Security**: Use HttpOnly, Secure, SameSite cookies
4. **Error Messages**: Avoid exposing sensitive information in error messages
5. **Dependencies**: Regularly update dependencies for security patches

---

This comprehensive architecture documentation provides a complete overview of the Agrinova frontend implementation, serving as a guide for developers joining the project or extending its functionality. The architecture emphasizes security, performance, and maintainability while providing a modern, accessible user experience.
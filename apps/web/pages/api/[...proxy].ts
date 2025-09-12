import { NextApiRequest, NextApiResponse } from 'next';
import { createProxyMiddleware } from 'http-proxy-middleware';
import { IncomingMessage } from 'http';

// Extended interfaces for proxy
interface ExtendedNextApiRequest extends NextApiRequest {
  url?: string;
}

interface ExtendedIncomingMessage extends IncomingMessage {
  url?: string;
}

// Backend API configuration - Updated to use Go GraphQL server
const API_BASE_URL = process.env.API_URL || 'http://localhost:8080';
const isDevelopment = process.env.NODE_ENV === 'development';

console.log(`🔄 API Proxy Configuration:`, {
  NODE_ENV: process.env.NODE_ENV,
  API_BASE_URL,
  isDevelopment
});

// Create proxy middleware
const apiProxy = createProxyMiddleware({
  target: API_BASE_URL,
  changeOrigin: true,
  pathRewrite: {
    '^/api/graphql': '/graphql', // Rewrite /api/graphql to /graphql for GraphQL server
    '^/api': '', // Remove /api prefix for other endpoints
  },
  // CRITICAL: Forward cookies and credentials
  onProxyReq: (proxyReq, req: ExtendedIncomingMessage) => {
    const rewrittenUrl = req.url?.replace(/^\/api\/graphql/, '/graphql') || req.url?.replace(/^\/api/, '') || req.url;
    console.log(`🔄 Proxying ${req.method} ${req.url} → ${API_BASE_URL}${rewrittenUrl}`);
    
    // Forward all headers including cookies
    if (req.headers.cookie) {
      console.log(`🍪 Forwarding cookies: ${req.headers.cookie}`);
    }
    
    // Ensure credentials are forwarded
    proxyReq.setHeader('x-forwarded-for', req.connection.remoteAddress || '');
    proxyReq.setHeader('x-forwarded-proto', req.connection.encrypted ? 'https' : 'http');
    proxyReq.setHeader('x-forwarded-host', req.headers.host || '');
  },
  
  onProxyRes: (proxyRes, req: ExtendedIncomingMessage, res) => {
    console.log(`✅ Proxy response ${proxyRes.statusCode} for ${req.method} ${req.url}`);
    
    // Forward Set-Cookie headers from backend to frontend
    if (proxyRes.headers['set-cookie']) {
      console.log(`🍪 Forwarding Set-Cookie headers:`, proxyRes.headers['set-cookie']);
    }
  },
  
  onError: (err, req: ExtendedIncomingMessage, res) => {
    console.error(`❌ Proxy error for ${req.method} ${req.url}:`, err.message);
    res.writeHead(500, {
      'Content-Type': 'application/json',
    });
    res.end(JSON.stringify({
      success: false,
      message: 'API Gateway Error',
      error: err.message,
      details: 'The backend API server may be down or unreachable'
    }));
  },
  
  // Enable logging for development
  logLevel: isDevelopment ? 'debug' : 'warn',
});

export default function handler(req: ExtendedNextApiRequest, res: NextApiResponse) {
  console.log(`🎯 API Gateway: ${req.method} ${req.url}`);
  
  // Add CORS headers for development
  if (isDevelopment) {
    res.setHeader('Access-Control-Allow-Origin', 'http://localhost:3000');
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, Cookie, x-platform, x-device-id');
  }
  
  // Handle preflight OPTIONS requests
  if (req.method === 'OPTIONS') {
    res.status(200).end();
    return;
  }
  
  // Ensure URL is set for proxy
  if (!req.url) {
    req.url = `/api/${(req.query.proxy as string[]).join('/')}`;
  }
  
  // Use proxy middleware
  return apiProxy(req as any, res as any);
}

export const config = {
  api: {
    bodyParser: false, // Required for proxy to handle body parsing
    externalResolver: true, // Required for proxy middleware
  },
};
'use client';

import { useState, useEffect } from 'react';
import cookieApiClient from '@/lib/api/cookie-client';
import cookieAuthService from '@/lib/auth/cookie-auth-service';

export default function AuthTestPage() {
  const [logs, setLogs] = useState<string[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const addLog = (message: string) => {
    console.log(message);
    setLogs(prev => [...prev, `${new Date().toLocaleTimeString()}: ${message}`]);
  };

  const testLogin = async () => {
    try {
      setLoading(true);
      addLog('🔄 Testing login with admin/demo123...');
      
      const result = await cookieAuthService.login({
        email: 'admin',
        password: 'demo123',
        rememberMe: false
      });
      
      if (result.success) {
        addLog('✅ Login successful!');
        addLog(`User: ${result.data?.user?.username} (${result.data?.user?.role})`);
      } else {
        addLog(`❌ Login failed: ${result.message}`);
      }
    } catch (error: any) {
      addLog(`❌ Login error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const testCookieExtraction = async () => {
    addLog('🍪 Testing cookie extraction...');
    
    const allCookies = document.cookie;
    addLog(`All cookies: ${allCookies}`);
    
    const hasSessionToken = allCookies.includes('session_token=');
    const hasCSRFToken = allCookies.includes('XSRF-TOKEN=');
    const hasUserInfo = allCookies.includes('user_info=');
    
    addLog(`Session token: ${hasSessionToken ? '✅' : '❌'}`);
    addLog(`CSRF token: ${hasCSRFToken ? '✅' : '❌'}`);
    addLog(`User info: ${hasUserInfo ? '✅' : '❌'}`);
    
    // Check if cookie client can extract session token
    const sessionTokenFromStorage = sessionStorage.getItem('agrinova_jwt_access');
    addLog(`Session token in storage: ${sessionTokenFromStorage ? '✅' : '❌'}`);
  };

  const testCompaniesAPI = async () => {
    try {
      setLoading(true);
      addLog('🏢 Testing companies API call...');
      
      const response = await cookieApiClient.get<any[]>('/companies');
      
      if (response.success && response.data) {
        addLog(`✅ Companies API success! Found ${Array.isArray(response.data) ? response.data.length : 0} companies`);
        setCompanies(response.data);
      } else {
        addLog('❌ Companies API failed - no data');
      }
    } catch (error: any) {
      addLog(`❌ Companies API error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const clearLogs = () => {
    setLogs([]);
    setCompanies([]);
  };

  const clearAuth = () => {
    // Clear all auth data
    sessionStorage.clear();
    document.cookie = 'session_token=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = 'XSRF-TOKEN=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    document.cookie = 'user_info=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;';
    addLog('🧹 Cleared all authentication data');
  };

  return (
    <div className="p-8 max-w-4xl mx-auto">
      <h1 className="text-3xl font-bold mb-8">Authentication Test Page</h1>
      
      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <div>
          <h2 className="text-xl font-semibold mb-4">Test Actions</h2>
          <div className="space-y-4">
            <button
              onClick={testLogin}
              disabled={loading}
              className="w-full px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 disabled:opacity-50"
            >
              {loading ? '⏳ Testing Login...' : '🔐 Test Login (admin/demo123)'}
            </button>
            
            <button
              onClick={testCookieExtraction}
              className="w-full px-4 py-2 bg-green-500 text-white rounded hover:bg-green-600"
            >
              🍪 Test Cookie Extraction
            </button>
            
            <button
              onClick={testCompaniesAPI}
              disabled={loading}
              className="w-full px-4 py-2 bg-purple-500 text-white rounded hover:bg-purple-600 disabled:opacity-50"
            >
              {loading ? '⏳ Testing API...' : '🏢 Test Companies API'}
            </button>
            
            <button
              onClick={clearAuth}
              className="w-full px-4 py-2 bg-orange-500 text-white rounded hover:bg-orange-600"
            >
              🧹 Clear Auth Data
            </button>
            
            <button
              onClick={clearLogs}
              className="w-full px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600"
            >
              🗑️ Clear Logs
            </button>
          </div>
        </div>
        
        <div>
          <h2 className="text-xl font-semibold mb-4">Test Results</h2>
          
          {companies.length > 0 && (
            <div className="mb-4 p-4 bg-green-50 border border-green-200 rounded">
              <h3 className="font-semibold text-green-800 mb-2">Companies Data:</h3>
              <div className="space-y-1">
                {companies.map((company, index) => (
                  <div key={index} className="text-sm text-green-700">
                    {company.name} (ID: {company.id})
                  </div>
                ))}
              </div>
            </div>
          )}
          
          <div className="bg-gray-50 border border-gray-200 rounded p-4 h-96 overflow-y-auto">
            <h3 className="font-semibold mb-2">Debug Logs:</h3>
            {logs.length === 0 ? (
              <p className="text-gray-500 italic">No logs yet. Run some tests!</p>
            ) : (
              <div className="space-y-1">
                {logs.map((log, index) => (
                  <div key={index} className="text-xs font-mono text-gray-700 break-words">
                    {log}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      
      <div className="mt-8 p-4 bg-blue-50 border border-blue-200 rounded">
        <h3 className="font-semibold text-blue-800 mb-2">Test Instructions:</h3>
        <ol className="text-sm text-blue-700 space-y-1 list-decimal list-inside">
          <li>First click "Test Login" to authenticate with admin/demo123</li>
          <li>Then click "Test Cookie Extraction" to verify cookies are set</li>
          <li>Finally click "Test Companies API" to verify API calls work with authentication</li>
          <li>Check browser console for detailed debugging information</li>
          <li>Use "Clear Auth Data" to reset and test again</li>
        </ol>
      </div>
    </div>
  );
}